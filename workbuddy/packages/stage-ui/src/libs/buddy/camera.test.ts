import { describe, expect, it, vi } from 'vitest'

import { CameraCapture } from './camera'

describe('camera lifecycle', () => {
  it('releases the camera and processing when switched off', async () => {
    const stop = vi.fn()
    const consumer = { start: vi.fn(async () => {}), stop: vi.fn() }
    const capture = new CameraCapture(async () => ({ getTracks: () => [{ stop }] }), consumer)
    await capture.start()
    expect(consumer.start).toHaveBeenCalledOnce()
    capture.stop()
    expect(stop).toHaveBeenCalledOnce()
    expect(consumer.stop).toHaveBeenCalledOnce()
  })

  it('does not begin processing if disabled while permission is pending', async () => {
    const stop = vi.fn()
    const stream = { getTracks: () => [{ stop }] }
    let release!: (value: typeof stream) => void
    const consumer = { start: vi.fn(async () => {}), stop: vi.fn() }
    const capture = new CameraCapture(() => new Promise(resolve => release = resolve), consumer)
    const opening = capture.start()
    capture.stop()
    release(stream)
    await opening
    expect(stop).toHaveBeenCalledOnce()
    expect(consumer.start).not.toHaveBeenCalled()
  })

  it('releases hardware if model initialization fails', async () => {
    const stop = vi.fn()
    const consumer = { start: vi.fn(async () => {
      throw new Error('model unavailable')
    }), stop: vi.fn() }
    const capture = new CameraCapture(async () => ({ getTracks: () => [{ stop }] }), consumer)
    await expect(capture.start()).rejects.toThrow('model unavailable')
    expect(stop).toHaveBeenCalledOnce()
    expect(consumer.stop).toHaveBeenCalledOnce()
  })
})
