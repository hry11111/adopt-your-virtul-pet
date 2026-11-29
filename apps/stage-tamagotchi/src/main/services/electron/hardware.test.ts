import { describe, expect, it } from 'vitest'

import {
  createRealtimeSampler,
  mergeGpuLists,
  parseNvidiaCudaVersion,
  parseNvidiaSmiCsv,
  parsePythonModulesOutput,
  parseWmiVideoControllers,
} from './hardware'

describe('electron hardware service parsers', () => {
  it('parses nvidia-smi CSV output with MiB VRAM', () => {
    const devices = parseNvidiaSmiCsv('NVIDIA GeForce RTX 4070 Laptop GPU, 8188, 566.14\n')
    expect(devices).toHaveLength(1)
    expect(devices[0]).toMatchObject({
      name: 'NVIDIA GeForce RTX 4070 Laptop GPU',
      vendor: 'NVIDIA',
      vramBytes: 8188 * 1024 * 1024,
      driverVersion: '566.14',
      cudaAvailable: true,
      source: 'nvidia-smi',
    })
  })

  it('parses CUDA version from nvidia-smi header', () => {
    expect(parseNvidiaCudaVersion('| NVIDIA-SMI 566.14   Driver Version: 566.14   CUDA Version: 12.7 |')).toBe('12.7')
  })

  it('parses single or array WMI JSON, skips virtual adapters without VRAM, and deduplicates against nvidia-smi', () => {
    const wmi = parseWmiVideoControllers(JSON.stringify([
      { Name: 'Sharing Monitor', AdapterCompatibility: 'cvte', AdapterRAM: null },
      { Name: 'NVIDIA GeForce RTX 4070 Laptop GPU', AdapterCompatibility: 'NVIDIA', AdapterRAM: 4293918720 },
      { Name: 'AMD Radeon(TM) Graphics', AdapterCompatibility: 'Advanced Micro Devices, Inc.', AdapterRAM: 536870912 },
    ]))
    const primary = parseNvidiaSmiCsv('NVIDIA GeForce RTX 4070 Laptop GPU, 8188, 566.14')
    const merged = mergeGpuLists(primary, wmi)

    expect(merged).toHaveLength(2)
    expect(merged[0].vramBytes).toBe(8188 * 1024 * 1024)
    expect(merged[1].name).toBe('AMD Radeon(TM) Graphics')
  })

  it('parses Python package JSON probe output safely', () => {
    const parsed = parsePythonModulesOutput('{"torch":{"available":true,"version":"2.5.1","cudaAvailable":true},"funasr":{"available":false}}')
    expect(parsed.torch?.cudaAvailable).toBe(true)
    expect(parsed.funasr?.available).toBe(false)
    expect(parsePythonModulesOutput('not-json')).toEqual({})
  })

  it('samples realtime CPU and memory metrics', () => {
    const sampler = createRealtimeSampler()
    const metrics = sampler()
    expect(metrics.memoryTotalBytes).toBeGreaterThan(0)
    expect(metrics.cpuUsagePercent).toBeGreaterThanOrEqual(0)
    expect(metrics.cpuUsagePercent).toBeLessThanOrEqual(100)
    expect(metrics.processRssBytes).toBeGreaterThan(0)
  })
})
