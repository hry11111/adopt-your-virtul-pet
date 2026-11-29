import type { HardwareStaticSnapshot } from './hardware-probe'

import { describe, expect, it } from 'vitest'

import {
  calculateCpuUsagePercent,
  classifyComputeTier,
  formatBytes,
  snapshotCpuTicks,
} from './hardware-probe'

function createBaseSnapshot(overrides: Partial<HardwareStaticSnapshot> = {}): HardwareStaticSnapshot {
  return {
    os: {
      platform: 'win32',
      release: '10.0.22631',
      arch: 'x64',
      distro: 'Windows 11',
      hostname: 'workbuddy-pc',
    },
    cpu: {
      model: 'AMD Ryzen 7 7840H',
      cores: 16,
      speedMHz: 3800,
    },
    memory: {
      totalBytes: 32 * 1024 ** 3,
    },
    disks: [],
    gpus: [],
    cuda: {
      available: false,
    },
    runtimes: [
      { id: 'node', name: 'Node.js', available: true, version: '24.11.1' },
      { id: 'python', name: 'Python', available: true, version: '3.11.9' },
    ],
    collectedAt: 1,
    ...overrides,
  }
}

describe('hardware-probe', () => {
  it('computes CPU usage percentage between snapshots', () => {
    const prev = snapshotCpuTicks([
      { times: { user: 100, nice: 0, sys: 50, idle: 850, irq: 0 } },
    ])
    const curr = snapshotCpuTicks([
      { times: { user: 250, nice: 0, sys: 100, idle: 1050, irq: 0 } },
    ])

    expect(calculateCpuUsagePercent(undefined, curr)).toBe(0)
    expect(calculateCpuUsagePercent(prev, curr)).toBe(50)
  })

  it('classifies high tier when CUDA GPU >= 6 GiB and nominal 16 GiB RAM (15.7 GiB usable)', () => {
    const result = classifyComputeTier(createBaseSnapshot({
      memory: { totalBytes: 15.7 * 1024 ** 3 },
      gpus: [{ name: 'NVIDIA GeForce RTX 4060 Laptop GPU', vramBytes: 8 * 1024 ** 3, cudaAvailable: true, source: 'nvidia-smi' }],
      cuda: { available: true, driverVersion: '576.88', cudaVersion: '12.9' },
    }))

    expect(result.tier).toBe('high')
    expect(result.maxVramGb).toBe(8)
    expect(result.notes).toContain('cuda_ready')
    expect(result.notes).toContain('vram_high')
  })

  it('classifies medium tier on multi-core CPU without CUDA', () => {
    const result = classifyComputeTier(createBaseSnapshot())
    expect(result.tier).toBe('medium')
    expect(result.notes).toContain('gpu_missing')
  })

  it('classifies low tier on low RAM and missing Python', () => {
    const result = classifyComputeTier(createBaseSnapshot({
      cpu: { model: 'Dual Core', cores: 4, speedMHz: 2200 },
      memory: { totalBytes: 8 * 1024 ** 3 },
      runtimes: [{ id: 'python', name: 'Python', available: false }],
    }))

    expect(result.tier).toBe('low')
    expect(result.notes).toContain('ram_low')
    expect(result.notes).toContain('python_missing')
  })

  it('formats bytes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1024 ** 3 * 16)).toBe('16 GiB')
  })
})
