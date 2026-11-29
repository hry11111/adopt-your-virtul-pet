import { BrowserWindow } from 'electron'

/** Keeps timers and audio running when the toolbox is hidden. Dispose on app exit. */
export function setupBuddyToolbox(url: string) {
  let window: BrowserWindow | undefined
  let loading: Promise<void> | undefined
  let disposed = false

  return {
    async open() {
      if (disposed)
        return
      if (!window || window.isDestroyed()) {
        const created = new BrowserWindow({
          title: 'WorkBuddy · 随身工具箱',
          width: 1000,
          height: 760,
          minWidth: 390,
          minHeight: 480,
          show: false,
          autoHideMenuBar: true,
          webPreferences: {
            contextIsolation: true,
            sandbox: true,
            nodeIntegration: false,
            backgroundThrottling: false,
          },
        })
        window = created
        created.on('close', (event) => {
          event.preventDefault()
          created.hide()
        })
        created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
        created.webContents.on('will-navigate', (event, target) => {
          if (target.split('#')[0] !== url.split('#')[0])
            event.preventDefault()
        })
        loading = created.loadURL(url).catch((error) => {
          if (!created.isDestroyed())
            created.destroy()
          if (window === created)
            window = undefined
          throw error
        })
      }
      await loading
      if (disposed || !window || window.isDestroyed())
        return
      if (window.isMinimized())
        window.restore()
      window.show()
      window.focus()
    },
    dispose() {
      disposed = true
      if (window && !window.isDestroyed())
        window.destroy()
      window = undefined
    },
  }
}
