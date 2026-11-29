import type { WebGPUCapabilities } from '@proj-airi/stage-shared/webgpu'

import type {
  ComputeTierRecommendation,
  HardwareRealtimeMetrics,
  HardwareStaticSnapshot,
} from '../../shared/hardware-probe'

import { errorMessageFrom } from '@moeru/std'
import { useElectronEventaInvoke } from '@proj-airi/electron-vueuse'
import { detectWebGPU } from '@proj-airi/stage-shared/webgpu'
import { useIntervalFn, useLocalStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'

import {
  electronHardwareGetRealtimeMetrics,
  electronHardwareGetStaticSnapshot,
} from '../../shared/eventa'
import { classifyComputeTier } from '../../shared/hardware-probe'

const REALTIME_POLL_INTERVAL_MS = 2000

export const useHardwareMonitorStore = defineStore('hardware-monitor', () => {
  const showStageHardwarePill = useLocalStorage<boolean>('settings/hardware/stage-pill-enabled', true)

  const getStaticSnapshot = useElectronEventaInvoke(electronHardwareGetStaticSnapshot)
  const getRealtimeMetrics = useElectronEventaInvoke(electronHardwareGetRealtimeMetrics)

  const staticSnapshot = shallowRef<HardwareStaticSnapshot>()
  const webgpuCapabilities = shallowRef<WebGPUCapabilities>()
  const realtimeMetrics = shallowRef<HardwareRealtimeMetrics>()

  const staticLoading = shallowRef(false)
  const staticError = shallowRef<string>()
  const realtimeError = shallowRef<string>()

  const recommendation = computed<ComputeTierRecommendation | undefined>(() => {
    if (!staticSnapshot.value)
      return undefined
    return classifyComputeTier(staticSnapshot.value)
  })

  let staticPromise: Promise<void> | undefined
  let realtimeSubscribers = 0

  async function refreshStaticReport() {
    if (staticPromise)
      return staticPromise

    staticLoading.value = true
    staticError.value = undefined
    staticPromise = (async () => {
      try {
        const [snapshot, webgpu] = await Promise.all([
          getStaticSnapshot(),
          detectWebGPU().catch(() => undefined),
        ])
        staticSnapshot.value = snapshot
        webgpuCapabilities.value = webgpu
      }
      catch (error) {
        staticError.value = errorMessageFrom(error) ?? 'Failed to inspect hardware'
      }
      finally {
        staticLoading.value = false
        staticPromise = undefined
      }
    })()

    return staticPromise
  }

  async function refreshRealtimeMetrics() {
    try {
      realtimeMetrics.value = await getRealtimeMetrics()
      realtimeError.value = undefined
    }
    catch (error) {
      realtimeError.value = errorMessageFrom(error) ?? 'Failed to sample realtime metrics'
    }
  }

  const { pause, resume } = useIntervalFn(() => {
    void refreshRealtimeMetrics()
  }, REALTIME_POLL_INTERVAL_MS, { immediate: false })

  function acquireRealtimePolling() {
    realtimeSubscribers += 1
    if (realtimeSubscribers === 1) {
      void refreshRealtimeMetrics()
      resume()
    }
  }

  function releaseRealtimePolling() {
    realtimeSubscribers = Math.max(0, realtimeSubscribers - 1)
    if (realtimeSubscribers === 0)
      pause()
  }

  return {
    showStageHardwarePill,
    staticSnapshot,
    webgpuCapabilities,
    realtimeMetrics,
    staticLoading,
    staticError,
    realtimeError,
    recommendation,
    refreshStaticReport,
    refreshRealtimeMetrics,
    acquireRealtimePolling,
    releaseRealtimePolling,
  }
})
