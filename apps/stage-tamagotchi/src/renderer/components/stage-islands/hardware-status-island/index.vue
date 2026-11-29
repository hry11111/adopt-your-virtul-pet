<script setup lang="ts">
import { useElectronEventaInvoke } from '@proj-airi/electron-vueuse'
import { useBackdropSurface } from '@proj-airi/stage-ui/composables/backdrop-surface'
import { Tooltip } from '@proj-airi/ui'
import { storeToRefs } from 'pinia'
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { electronOpenSettings } from '../../../../shared/eventa'
import { formatBytes } from '../../../../shared/hardware-probe'
import { stageOpaqueAttribute } from '../../../composables/use-stage-painted-mask'
import { useHardwareMonitorStore } from '../../../stores/hardware-monitor'

const { t } = useI18n()
const hardwareStore = useHardwareMonitorStore()
const {
  realtimeMetrics,
  showStageHardwarePill,
  staticSnapshot,
} = storeToRefs(hardwareStore)
const openSettings = useElectronEventaInvoke(electronOpenSettings)

useBackdropSurface(useTemplateRef<HTMLElement>('pill'))

let pollingAcquired = false
watch(showStageHardwarePill, (enabled) => {
  if (enabled && !pollingAcquired) {
    pollingAcquired = true
    hardwareStore.acquireRealtimePolling()
    if (!staticSnapshot.value)
      void hardwareStore.refreshStaticReport()
  }
  else if (!enabled && pollingAcquired) {
    pollingAcquired = false
    hardwareStore.releaseRealtimePolling()
  }
}, { immediate: true })

onUnmounted(() => {
  if (pollingAcquired) {
    pollingAcquired = false
    hardwareStore.releaseRealtimePolling()
  }
})

const cpuPercent = computed(() => Math.round(realtimeMetrics.value?.cpuUsagePercent ?? 0))
const memoryPercent = computed(() => Math.round(realtimeMetrics.value?.memoryUsagePercent ?? 0))

const statusDotClass = computed(() => {
  const peak = Math.max(cpuPercent.value, memoryPercent.value)
  if (peak >= 90)
    return 'bg-red-500'
  if (peak >= 75)
    return 'bg-amber-500'
  return 'bg-emerald-500'
})

const tooltipText = computed(() => {
  if (!realtimeMetrics.value)
    return t('tamagotchi.settings.pages.system.hardware.pill.tooltip-loading')

  const gpuName = staticSnapshot.value?.gpus[0]?.name
  const memText = `${formatBytes(realtimeMetrics.value.memoryUsedBytes)} / ${formatBytes(realtimeMetrics.value.memoryTotalBytes)}`
  const rssText = formatBytes(realtimeMetrics.value.processRssBytes)
  const parts = [
    `CPU ${cpuPercent.value}%`,
    `RAM ${memText} (${memoryPercent.value}%)`,
    `App ${rssText}`,
  ]
  if (gpuName)
    parts.push(gpuName)
  return `${parts.join(' · ')} — ${t('tamagotchi.settings.pages.system.hardware.pill.open-settings')}`
})
</script>

<template>
  <div v-if="showStageHardwarePill" :class="['pointer-events-none fixed left-3 top-3 z-20 flex items-center']">
    <Tooltip :label="tooltipText" side="bottom" variant="blurry">
      <button
        ref="pill"
        type="button"
        :[stageOpaqueAttribute]="true"
        :aria-label="t('tamagotchi.settings.pages.system.hardware.title')"
        :class="[
          'pointer-events-auto flex cursor-pointer items-center gap-2',
          'rounded-full px-2.5 py-1 text-xs font-mono shadow-md backdrop-blur-md transition-colors',
          'border border-neutral-200/70 bg-white/80 text-neutral-700 hover:bg-white/95',
          'dark:border-neutral-700/70 dark:bg-neutral-900/80 dark:text-neutral-200 dark:hover:bg-neutral-900/95',
        ]"
        @click="openSettings({ route: '/settings/system/hardware' })"
      >
        <span :class="['size-2 shrink-0 rounded-full', statusDotClass]" />
        <span :class="['i-solar:cpu-bolt-bold-duotone size-3.5 shrink-0 text-primary-500']" />
        <span>CPU {{ cpuPercent }}%</span>
        <span :class="['text-neutral-400 dark:text-neutral-500']">·</span>
        <span>RAM {{ memoryPercent }}%</span>
      </button>
    </Tooltip>
  </div>
</template>
