import { expect, it } from 'vitest'
import { BuddyGait } from './gait'

it('stands and alternates foot motion while walking, then settles before sitting', () => {
  const gait = new BuddyGait()
  expect(gait.frame(16, false).standing).toBe(false)
  const first = gait.frame(80, true)
  expect(first.standing).toBe(true)
  expect(first.left).toBeGreaterThan(0)
  expect(first.right).toBeLessThan(0)
  let later = first
  for (let i = 0; i < 4; i++)
    later = gait.frame(80, true)
  expect(later.left).toBeLessThan(0)
  expect(later.right).toBeGreaterThan(0)
  expect(gait.frame(80, false).standing).toBe(true)
  for (let i = 0; i < 5; i++)
    later = gait.frame(80, false)
  expect(later).toEqual({ standing: false, left: 0, right: 0, bob: 0 })
})
