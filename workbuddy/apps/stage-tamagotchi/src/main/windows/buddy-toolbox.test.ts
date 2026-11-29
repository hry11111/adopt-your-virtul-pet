import { EventEmitter } from 'node:events'

import { beforeEach, expect, it, vi } from 'vitest'

import { setupBuddyToolbox } from './buddy-toolbox'

const electron = vi.hoisted(() => ({ windows: [] as any[] }))
vi.mock('electron', () => ({
  BrowserWindow: class extends EventEmitter {
    visible = false
    destroyed = false
    minimized = false
    loadURL = vi.fn(async () => {})
    webContents = { setWindowOpenHandler: vi.fn(), on: vi.fn() }
    constructor(readonly options: any) {
      super()
      electron.windows.push(this)
    }

    isDestroyed() { return this.destroyed }
    isMinimized() { return this.minimized }
    restore() { this.minimized = false }
    show() { this.visible = true }
    hide() { this.visible = false }
    focus() {}
    destroy() {
      this.destroyed = true
    }
  },
}))

beforeEach(() => {
  electron.windows.length = 0
})

it('reopens the same running toolbox after closing without resetting its timers', async () => {
  const toolbox = setupBuddyToolbox('file:///app/renderer/toolbox/index.html')
  await Promise.all([toolbox.open(), toolbox.open()])
  expect(electron.windows).toHaveLength(1)
  const window = electron.windows[0]
  expect(window.visible).toBe(true)
  const preventDefault = vi.fn()
  window.emit('close', { preventDefault })
  expect(preventDefault).toHaveBeenCalledOnce()
  expect(window.visible).toBe(false)
  expect(window.destroyed).toBe(false)
  await toolbox.open()
  expect(window.visible).toBe(true)
  expect(window.loadURL).toHaveBeenCalledExactlyOnceWith('file:///app/renderer/toolbox/index.html')
  toolbox.dispose()
  expect(window.destroyed).toBe(true)
})
