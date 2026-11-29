import { describe, expect, it } from 'vitest'

import { BuddyMovement, BuddyToolbar, fitBuddyBounds } from './movement'

describe('buddy desktop movement and controls', () => {
  it('keeps the selected 65% size while walking despite native DPI rounding drift', () => {
    const area = { x: 0, y: 0, width: 1920, height: 1080 }
    let bounds = fitBuddyBounds({ x: 100, y: 200, width: 330, height: 440 }, area, { scale: 0.65 })
    for (let i = 0; i < 20; i++) {
      bounds = fitBuddyBounds({ ...bounds, width: bounds.width + 1, height: bounds.height + 1 }, area, { dx: 3, dy: 0, scale: 0.65 })
    }
    expect(bounds).toEqual({ x: 218, y: 242, width: 215, height: 398 })
  })
  it('walks autonomously but yields immediately to interaction and sleep', () => {
    const movement = new BuddyMovement()
    let distance = 0
    for (let elapsed = 0; elapsed < 30_000; elapsed += 100) {
      const step = movement.step(elapsed, true, false, 0.7)
      distance += Math.hypot(step.x, step.y)
      expect(Math.hypot(step.x, step.y)).toBeLessThanOrEqual(12)
    }
    expect(distance).toBeGreaterThan(100)
    expect(movement.step(30_100, true, true, 0.7)).toEqual({ x: 0, y: 0 })
    expect(movement.step(30_200, false, false, 0.7)).toEqual({ x: 0, y: 0 })
  })
  it('keeps the whole resized pet inside a negative-coordinate monitor work area', () => {
    const area = { x: -1920, y: 0, width: 1920, height: 1040 }
    const result = fitBuddyBounds({ x: -100, y: 800, width: 330, height: 440 }, area, { scale: 1.5 })
    expect(result.width).toBe(495)
    expect(result.height).toBe(772)
    expect(result.x + result.width).toBeLessThanOrEqual(0)
    expect(result.y + result.height).toBeLessThanOrEqual(1040)
    expect(result.x).toBeGreaterThanOrEqual(-1920)
  })
  it('reserves speech space at 65% without reducing the pet area or moving its feet', () => {
    const result = fitBuddyBounds({ x: 400, y: 300, width: 215, height: 286 }, { x: 0, y: 0, width: 1920, height: 1080 }, { scale: 0.65 })
    expect(result.height - 112).toBe(286)
    expect(result.y + result.height).toBe(586)
  })
  it('stops at the desktop edge and rejects invalid geometry', () => {
    const bounds = { x: 0, y: 0, width: 330, height: 440 }
    const area = { x: 0, y: 0, width: 1280, height: 720 }
    expect(fitBuddyBounds(bounds, area, { dx: -80, dy: 900 })).toEqual({ ...bounds, y: 280 })
    expect(() => fitBuddyBounds(bounds, area, { scale: Number.NaN })).toThrow()
  })
  it('hides idle controls, reveals on approach, and keeps an open panel usable', () => {
    const toolbar = new BuddyToolbar()
    expect(toolbar.visible(0, false)).toBe(false)
    toolbar.reveal(100)
    expect(toolbar.visible(200, false)).toBe(true)
    expect(toolbar.visible(3000, false)).toBe(false)
    expect(toolbar.visible(3000, true)).toBe(true)
  })
})
