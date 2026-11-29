import type { WidgetsAddPayload, WidgetSnapshot } from '../../shared/eventa'

import { expect, it, vi } from 'vitest'

import { MountainTeahouse } from './mountain-teahouse'

function windowService() {
  let current: WidgetSnapshot | undefined
  return {
    prepare: vi.fn(async () => 'mountain-teahouse'),
    fetch: vi.fn(async () => current),
    add: vi.fn(async (payload: WidgetsAddPayload) => {
      current = { id: 'mountain-teahouse', componentName: payload.componentName, componentProps: {}, alwaysOnTop: false, size: 'l', ttlMs: 0 }
      return current.id
    }),
    show: vi.fn(async () => {}),
  }
}

it('opens the tea game once for concurrent clicks and reopens it without replacing the current game', async () => {
  const ports = windowService()
  const game = new MountainTeahouse(ports)
  await Promise.all([game.open(), game.open()])
  expect(ports.show).toHaveBeenCalledExactlyOnceWith({ id: 'mountain-teahouse' })
  expect(ports.add).toHaveBeenCalledOnce()
  expect(ports.add.mock.calls[0][0].componentName).toBe('mountain-teahouse')
  await game.open()
  expect(ports.show).toHaveBeenCalledTimes(2)
  expect(ports.add).toHaveBeenCalledOnce()
})

it('reports an unavailable game window and permits retry after the service recovers', async () => {
  const ports = windowService()
  ports.prepare.mockRejectedValueOnce(new Error('Window service unavailable'))
  const game = new MountainTeahouse(ports)
  await expect(game.open()).rejects.toThrow('Window service unavailable')
  expect(ports.show).not.toHaveBeenCalled()
  await game.open()
  expect(ports.show).toHaveBeenCalledOnce()
})
