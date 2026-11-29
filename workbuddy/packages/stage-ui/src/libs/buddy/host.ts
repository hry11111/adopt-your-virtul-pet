import type { InjectionKey } from 'vue'

export interface BuddyHost {
  nearby: () => boolean
  move: (dx: number, dy: number, scale: number) => Promise<void>
  resize: (scale: number) => Promise<void>
  drag: () => Promise<void>
  controls: (visible: boolean) => void
  openToolbox: () => Promise<void>
  openGame: () => Promise<void>
}

export const buddyHostKey: InjectionKey<BuddyHost> = Symbol('buddy-host')
