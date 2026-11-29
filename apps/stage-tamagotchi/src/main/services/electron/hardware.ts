import type { createContext } from '@moeru/eventa/adapters/electron/main'

import type {
  CpuTickSnapshot,
  DiskVolumeInfo,
  GpuDeviceInfo,
  HardwareRealtimeMetrics,
  HardwareStaticSnapshot,
  RuntimeCheckItem,
} from '../../../shared/hardware-probe'

import { execFile } from 'node:child_process'
import { statfs } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

import { defineInvokeHandler } from '@moeru/eventa'
import { app } from 'electron'

import {
  electronHardwareGetRealtimeMetrics,
  electronHardwareGetStaticSnapshot,
} from '../../../shared/eventa'
import {
  calculateCpuUsagePercent,
  snapshotCpuTicks,
} from '../../../shared/hardware-probe'

const execFileAsync = promisify(execFile)

interface PythonProbeResult {
  torch?: { available: boolean, version?: string, cudaAvailable?: boolean, detail?: string }
  onnxruntime?: { available: boolean, version?: string, detail?: string }
  funasr?: { available: boolean, version?: string, detail?: string }
  sherpa_onnx?: { available: boolean, version?: string, detail?: string }
}

async function execCommandSafe(command: string, args: string[], timeoutMs = 8000): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync(command, args, {
      timeout: timeoutMs,
      windowsHide: true,
      maxBuffer: 1024 * 1024,
    })
    return stdout.trim()
  }
  catch {
    return undefined
  }
}

export function parseNvidiaSmiCsv(output: string | undefined): GpuDeviceInfo[] {
  if (!output)
    return []

  const devices: GpuDeviceInfo[] = []
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line)
      continue

    const [namePart, vramMiBPart, driverPart] = line.split(',').map(part => part.trim())
    if (!namePart)
      continue

    const vramMiB = Number(vramMiBPart)
    devices.push({
      name: namePart,
      vendor: 'NVIDIA',
      vramBytes: Number.isFinite(vramMiB) && vramMiB > 0 ? vramMiB * 1024 * 1024 : undefined,
      driverVersion: driverPart || undefined,
      cudaAvailable: true,
      source: 'nvidia-smi',
    })
  }
  return devices
}

export function parseNvidiaCudaVersion(output: string | undefined): string | undefined {
  if (!output)
    return undefined
  const match = output.match(/CUDA Version:\s*([\d.]+)/i)
  return match?.[1]
}

export function parseWmiVideoControllers(jsonText: string | undefined): GpuDeviceInfo[] {
  if (!jsonText)
    return []

  try {
    const parsed: unknown = JSON.parse(jsonText)
    const items = Array.isArray(parsed) ? parsed : [parsed]
    const devices: GpuDeviceInfo[] = []

    for (const item of items) {
      if (!item || typeof item !== 'object')
        continue
      const record = item as Record<string, unknown>
      const name = typeof record.Name === 'string' ? record.Name.trim() : ''
      if (!name)
        continue

      const rawRam = Number(record.AdapterRAM)
      if (!Number.isFinite(rawRam) || rawRam <= 0)
        continue

      devices.push({
        name,
        vendor: typeof record.AdapterCompatibility === 'string' ? record.AdapterCompatibility.trim() : undefined,
        vramBytes: rawRam,
        driverVersion: typeof record.DriverVersion === 'string' ? record.DriverVersion.trim() : undefined,
        source: 'wmi',
      })
    }
    return devices
  }
  catch {
    return []
  }
}

export function mergeGpuLists(primary: GpuDeviceInfo[], secondary: GpuDeviceInfo[]): GpuDeviceInfo[] {
  const merged = [...primary]
  for (const candidate of secondary) {
    const duplicate = merged.some(item => item.name.toLowerCase() === candidate.name.toLowerCase())
    if (!duplicate)
      merged.push(candidate)
  }
  return merged
}

export function parsePythonModulesOutput(output: string | undefined): PythonProbeResult {
  if (!output)
    return {}
  try {
    const parsed: unknown = JSON.parse(output)
    return parsed && typeof parsed === 'object' ? (parsed as PythonProbeResult) : {}
  }
  catch {
    return {}
  }
}

async function detectDisks(): Promise<DiskVolumeInfo[]> {
  const roots = new Set<string>()
  roots.add(path.parse(process.cwd()).root)
  roots.add(path.parse(os.homedir()).root)
  try {
    roots.add(path.parse(app.getPath('userData')).root)
  }
  catch {
    // Ignore when Electron app paths are unavailable in standalone test contexts.
  }

  const results = await Promise.all(Array.from(roots).map(async (mountPath): Promise<DiskVolumeInfo | undefined> => {
    try {
      const stats = await statfs(mountPath)
      const blockSize = Number(stats.bsize)
      return {
        mountPath,
        totalBytes: Number(stats.blocks) * blockSize,
        freeBytes: Number(stats.bfree) * blockSize,
        availableBytes: Number(stats.bavail) * blockSize,
      }
    }
    catch {
      return undefined
    }
  }))

  return results.filter((item): item is DiskVolumeInfo => Boolean(item))
}

async function detectOsDistro(): Promise<string> {
  if (process.platform === 'win32') {
    const caption = await execCommandSafe('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      '(Get-CimInstance Win32_OperatingSystem).Caption',
    ])
    if (caption)
      return caption
  }
  return `${os.type()} ${os.release()}`
}

async function detectPythonCommand(): Promise<{ command: string, baseArgs: string[], version: string } | undefined> {
  const candidates: Array<{ command: string, baseArgs: string[] }> = process.platform === 'win32'
    ? [
        { command: 'python', baseArgs: [] },
        { command: 'py', baseArgs: ['-3'] },
      ]
    : [
        { command: 'python3', baseArgs: [] },
        { command: 'python', baseArgs: [] },
      ]

  for (const candidate of candidates) {
    const output = await execCommandSafe(candidate.command, [...candidate.baseArgs, '--version'])
    const match = output?.match(/Python\s+([\d.]+)/i)
    if (match?.[1]) {
      return {
        command: candidate.command,
        baseArgs: candidate.baseArgs,
        version: match[1],
      }
    }
  }
  return undefined
}

async function detectPythonPackages(command: string, baseArgs: string[]): Promise<PythonProbeResult> {
  const script = [
    'import importlib.util, json',
    'res = {}',
    'for m in ("torch", "onnxruntime", "funasr", "sherpa_onnx"):',
    '  if importlib.util.find_spec(m) is None:',
    '    res[m] = {"available": False}',
    '  else:',
    '    try:',
    '      mod = __import__(m)',
    '      item = {"available": True, "version": getattr(mod, "__version__", None)}',
    '      if m == "torch" and hasattr(mod, "cuda"):',
    '        item["cudaAvailable"] = bool(mod.cuda.is_available())',
    '      res[m] = item',
    '    except Exception as exc:',
    '      res[m] = {"available": False, "detail": str(exc)}',
    'print(json.dumps(res))',
  ].join('\n')

  const output = await execCommandSafe(command, [...baseArgs, '-c', script], 8000)
  return parsePythonModulesOutput(output)
}

async function detectRuntimes(nvidiaVersion?: string): Promise<RuntimeCheckItem[]> {
  const [uvOutput, ffmpegOutput, pythonInfo] = await Promise.all([
    execCommandSafe('uv', ['--version']),
    execCommandSafe('ffmpeg', ['-version']),
    detectPythonCommand(),
  ])

  const pythonModules = pythonInfo
    ? await detectPythonPackages(pythonInfo.command, pythonInfo.baseArgs)
    : {}

  const ffmpegVersion = ffmpegOutput?.split(/\r?\n/)[0]?.match(/ffmpeg version\s+([^\s]+)/i)?.[1]
  const uvVersion = uvOutput?.match(/uv\s+([^\s]+)/i)?.[1]

  return [
    {
      id: 'node',
      name: 'Node.js',
      available: true,
      version: process.versions.node,
    },
    {
      id: 'python',
      name: 'Python',
      available: Boolean(pythonInfo),
      version: pythonInfo?.version,
      detail: pythonInfo ? [pythonInfo.command, ...pythonInfo.baseArgs].join(' ') : undefined,
    },
    {
      id: 'uv',
      name: 'uv',
      available: Boolean(uvOutput),
      version: uvVersion,
    },
    {
      id: 'ffmpeg',
      name: 'FFmpeg',
      available: Boolean(ffmpegOutput),
      version: ffmpegVersion,
    },
    {
      id: 'nvidia-smi',
      name: 'NVIDIA SMI',
      available: Boolean(nvidiaVersion),
      version: nvidiaVersion,
    },
    {
      id: 'torch',
      name: 'PyTorch',
      available: Boolean(pythonModules.torch?.available),
      version: pythonModules.torch?.version,
      detail: pythonModules.torch?.available
        ? (pythonModules.torch.cudaAvailable ? 'CUDA enabled' : 'CPU only')
        : pythonModules.torch?.detail,
    },
    {
      id: 'onnxruntime',
      name: 'ONNX Runtime',
      available: Boolean(pythonModules.onnxruntime?.available),
      version: pythonModules.onnxruntime?.version,
      detail: pythonModules.onnxruntime?.detail,
    },
    {
      id: 'funasr',
      name: 'FunASR (SenseVoice)',
      available: Boolean(pythonModules.funasr?.available),
      version: pythonModules.funasr?.version,
      detail: pythonModules.funasr?.detail,
    },
    {
      id: 'sherpa-onnx',
      name: 'sherpa-onnx',
      available: Boolean(pythonModules.sherpa_onnx?.available),
      version: pythonModules.sherpa_onnx?.version,
      detail: pythonModules.sherpa_onnx?.detail,
    },
  ]
}

async function detectGpus(): Promise<{ gpus: GpuDeviceInfo[], cudaAvailable: boolean, driverVersion?: string, cudaVersion?: string }> {
  const [nvidiaCsv, nvidiaHeader, wmiJson] = await Promise.all([
    execCommandSafe('nvidia-smi', ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits']),
    execCommandSafe('nvidia-smi', []),
    process.platform === 'win32'
      ? execCommandSafe('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Get-CimInstance Win32_VideoController | Select-Object Name,AdapterCompatibility,AdapterRAM,DriverVersion | ConvertTo-Json -Compress',
        ])
      : Promise.resolve(undefined),
  ])

  const nvidiaGpus = parseNvidiaSmiCsv(nvidiaCsv)
  const wmiGpus = parseWmiVideoControllers(wmiJson)
  const gpus = mergeGpuLists(nvidiaGpus, wmiGpus)
  const cudaVersion = parseNvidiaCudaVersion(nvidiaHeader)

  return {
    gpus,
    cudaAvailable: nvidiaGpus.length > 0,
    driverVersion: nvidiaGpus[0]?.driverVersion,
    cudaVersion,
  }
}

export async function collectHardwareStaticSnapshot(): Promise<HardwareStaticSnapshot> {
  const cpus = os.cpus()
  const [distro, disks, gpuSummary] = await Promise.all([
    detectOsDistro(),
    detectDisks(),
    detectGpus(),
  ])

  const runtimes = await detectRuntimes(gpuSummary.driverVersion)

  return {
    os: {
      platform: process.platform,
      release: os.release(),
      arch: os.arch(),
      distro,
      hostname: os.hostname(),
    },
    cpu: {
      model: cpus[0]?.model.trim() || 'Unknown CPU',
      cores: cpus.length,
      speedMHz: cpus[0]?.speed || 0,
    },
    memory: {
      totalBytes: os.totalmem(),
    },
    disks,
    gpus: gpuSummary.gpus,
    cuda: {
      available: gpuSummary.cudaAvailable,
      driverVersion: gpuSummary.driverVersion,
      cudaVersion: gpuSummary.cudaVersion,
    },
    runtimes,
    collectedAt: Date.now(),
  }
}

export function createRealtimeSampler() {
  let previousTicks: CpuTickSnapshot | undefined = snapshotCpuTicks(os.cpus())

  return (): HardwareRealtimeMetrics => {
    const currentTicks = snapshotCpuTicks(os.cpus())
    const cpuUsagePercent = calculateCpuUsagePercent(previousTicks, currentTicks)
    previousTicks = currentTicks

    const memoryTotalBytes = os.totalmem()
    const memoryFreeBytes = os.freemem()
    const memoryUsedBytes = Math.max(0, memoryTotalBytes - memoryFreeBytes)
    const memoryUsagePercent = memoryTotalBytes > 0
      ? Math.round((memoryUsedBytes / memoryTotalBytes) * 1000) / 10
      : 0

    return {
      cpuUsagePercent,
      memoryTotalBytes,
      memoryUsedBytes,
      memoryFreeBytes,
      memoryUsagePercent,
      processRssBytes: process.memoryUsage().rss,
      uptimeSeconds: os.uptime(),
      sampledAt: Date.now(),
    }
  }
}

export function createHardwareService(params: { context: ReturnType<typeof createContext>['context'] }) {
  const sampleRealtime = createRealtimeSampler()

  defineInvokeHandler(params.context, electronHardwareGetStaticSnapshot, () => collectHardwareStaticSnapshot())
  defineInvokeHandler(params.context, electronHardwareGetRealtimeMetrics, () => sampleRealtime())
}
