import type { WidgetsAddPayload, WidgetSnapshot } from '../../shared/eventa'

interface WindowPorts {
  prepare: (request: { id: string }) => Promise<string | undefined>
  fetch: (request: { id: string }) => Promise<WidgetSnapshot | void>
  add: (request: WidgetsAddPayload) => Promise<string | undefined>
  show: (request: { id: string }) => Promise<void>
}

/** Opens one persistent tea house through the desktop's Eventa window services. */
export class MountainTeahouse {
  private pending?: Promise<void>

  constructor(private readonly ports: WindowPorts) {}

  open(): Promise<void> {
    this.pending ??= this.openWindow().finally(() => {
      this.pending = undefined
    })
    return this.pending
  }

  private async openWindow() {
    const id = await this.ports.prepare({ id: 'mountain-teahouse' })
    if (!id)
      throw new Error('Tea house window unavailable')
    const current = await this.ports.fetch({ id })
    if (!current) {
      const added = await this.ports.add({
        id,
        componentName: 'mountain-teahouse',
        componentProps: {},
        size: 'l',
        windowSize: { width: 1280, height: 820, minWidth: 360, minHeight: 640 },
        ttlMs: 0,
      })
      if (!added)
        throw new Error('Tea house could not be added')
    }
    await this.ports.show({ id })
  }
}
