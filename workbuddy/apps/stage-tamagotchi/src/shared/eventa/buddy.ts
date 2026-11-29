import { defineInvokeEventa } from '@moeru/eventa'

export interface BuddyLocalConfig {
  port: number
  token: string
  model: string
}

export const electronBuddyLocalConfig = defineInvokeEventa<BuddyLocalConfig | null>('eventa:invoke:electron:buddy:local-config')
export const electronBuddyOpenToolbox = defineInvokeEventa<void>('eventa:invoke:electron:buddy:open-toolbox')
export const electronBuddyBounds = defineInvokeEventa<void, { dx?: number, dy?: number, scale?: number }>('eventa:invoke:electron:buddy:bounds')
