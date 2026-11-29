import { expect, it, vi } from 'vitest'
import { openBuddyActivity } from './activities'

it('opens the playable tea house and tools in reusable browser windows', async () => {
  const focus = vi.fn()
  const browser = vi.fn(() => ({ focus }))
  await openBuddyActivity('game', undefined, browser)
  await openBuddyActivity('toolbox', undefined, browser)
  expect(browser.mock.calls).toEqual([
    ['/mountain-teahouse/game.html', 'buddy-game'],
    ['/toolbox/index.html', 'buddy-toolbox'],
  ])
  expect(focus).toHaveBeenCalledTimes(2)
})

it('reports a blocked browser window so the user can retry', async () => {
  await expect(openBuddyActivity('game', undefined, () => null)).rejects.toThrow('请允许弹出窗口后重试')
})
