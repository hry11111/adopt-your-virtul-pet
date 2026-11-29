export interface CpuTimesLike {
  idle: number
  user: number
  nice: number
  sys: number
  irq: number
}

export interface CpuTickSnapshot {
  idle: number
  total: number
}

export interface GpuDeviceInfo {
  name: string
  vendor?: string
  vramBytes?: number
  driverVersion?: string
  cudaAvailable?: boolean
  source: 'nvidia-smi' | 'wmi' | 'system-profiler' | 'lspci'
}

export interface DiskVolumeInfo {
  mountPath: string
  totalBytes: number
  freeBytes: number
  availableBytes: number
}

export type RuntimeToolId
  = | 'node'
    | 'python'
    | 'uv'
    | 'ffmpeg'
    | 'nvidia-smi'
    | 'torch'
    | 'onnxruntime'
    | 'funasr'
    | 'sherpa-onnx'

export interface RuntimeCheckItem {
  id: RuntimeToolId
  name: string
  available: boolean
  version?: string
  detail?: string
}

export interface HardwareStaticSnapshot {
  os: {
    platform: string
    release: string
    arch: string
    distro: string
    hostname: string
  }
  cpu: {
    model: string
    cores: number
    speedMHz: number
  }
  memory: {
    totalBytes: number
  }
  disks: DiskVolumeInfo[]
  gpus: GpuDeviceInfo[]
  cuda: {
    available: boolean
    driverVersion?: string
    cudaVersion?: string
  }
  runtimes: RuntimeCheckItem[]
  collectedAt: number
}

export interface HardwareRealtimeMetrics {
  cpuUsagePercent: number
  memoryTotalBytes: number
  memoryUsedBytes: number
  memoryFreeBytes: number
  memoryUsagePercent: number
  processRssBytes: number
  uptimeSeconds: number
  sampledAt: number
}

export type ComputeTier = 'low' | 'medium' | 'high'

export type HardwareRecommendationNote
  = | 'cuda_ready'
    | 'vram_high'
    | 'vram_limited'
    | 'ram_low'
    | 'python_missing'
    | 'gpu_missing'

export interface ComputeTierRecommendation {
  tier: ComputeTier
  maxVramGb: number
  totalRamGb: number
  notes: HardwareRecommendationNote[]
}

const GB_BYTES = 1024 ** 3

/** Aggregated CPU tick totals across all logical cores. */
export function snapshotCpuTicks(cpus: readonly { times: CpuTimesLike }[]): CpuTickSnapshot {
  let idle = 0
  let total = 0

  for (const cpu of cpus) {
    const { user, nice, sys, idle: cpuIdle, irq } = cpu.times
    idle += cpuIdle
    total += user + nice + sys + cpuIdle + irq
  }

  return { idle, total }
}

/** Computes CPU utilization percentage (0-100) between two snapshots. */
export function calculateCpuUsagePercent(previous: CpuTickSnapshot | undefined, current: CpuTickSnapshot): number {
  if (!previous)
    return 0

  const totalDelta = current.total - previous.total
  const idleDelta = current.idle - previous.idle
  if (totalDelta <= 0)
    return 0

  const busyRatio = (totalDelta - idleDelta) / totalDelta
  return Math.max(0, Math.min(100, Math.round(busyRatio * 1000) / 10))
}

/** Classifies local AI compute tier for WorkBuddy voice and vision workloads. */
export function classifyComputeTier(snapshot: HardwareStaticSnapshot): ComputeTierRecommendation {
  const totalRamGb = Math.round((snapshot.memory.totalBytes / GB_BYTES) * 10) / 10
  const maxVramBytes = snapshot.gpus.reduce((max, gpu) => Math.max(max, gpu.vramBytes ?? 0), 0)
  const maxVramGb = Math.round((maxVramBytes / GB_BYTES) * 10) / 10
  const hasPython = snapshot.runtimes.some(item => item.id === 'python' && item.available)
  const notes: HardwareRecommendationNote[] = []

  if (snapshot.cuda.available)
    notes.push('cuda_ready')
  if (snapshot.gpus.length === 0)
    notes.push('gpu_missing')
  else if (maxVramGb >= 6)
    notes.push('vram_high')
  else if (maxVramGb > 0 && maxVramGb < 4)
    notes.push('vram_limited')

  if (totalRamGb < 12)
    notes.push('ram_low')
  if (!hasPython)
    notes.push('python_missing')

  // Account for OS/iGPU reserved memory on nominal 16 GiB systems (often ~15.5-15.8 GiB reported).
  let tier: ComputeTier = 'low'
  if (snapshot.cuda.available && maxVramGb >= 6 && totalRamGb >= 14.5)
    tier = 'high'
  else if (totalRamGb >= 14.5 && (snapshot.cuda.available || snapshot.cpu.cores >= 8 || maxVramGb >= 4))
    tier = 'medium'

  return {
    tier,
    maxVramGb,
    totalRamGb,
    notes,
  }
}

/** Formats byte counts into readable GiB/MiB strings. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0)
    return '0 B'

  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let value = bytes
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index += 1
  }

  return `${value >= 10 || index === 0 ? Math.round(value * 10) / 10 : value.toFixed(2)} ${units[index]}`
}
