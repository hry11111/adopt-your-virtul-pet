<script setup lang="ts">
import type { ComputeTier, HardwareRecommendationNote } from '../../../../shared/hardware-probe'

import { Section } from '@proj-airi/stage-ui/components'
import { Alert, Button, Callout, FieldCheckbox, Progress } from '@proj-airi/ui'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'

import { formatBytes } from '../../../../shared/hardware-probe'
import { useHardwareMonitorStore } from '../../../stores/hardware-monitor'

const { t } = useI18n()

const hardwareStore = useHardwareMonitorStore()
const {
  realtimeError,
  realtimeMetrics,
  recommendation,
  showStageHardwarePill,
  staticError,
  staticLoading,
  staticSnapshot,
  webgpuCapabilities,
} = storeToRefs(hardwareStore)

const copying = shallowRef(false)

onMounted(() => {
  hardwareStore.acquireRealtimePolling()
  void hardwareStore.refreshStaticReport()
})

onUnmounted(() => {
  hardwareStore.releaseRealtimePolling()
})

const cpuPercent = computed(() => realtimeMetrics.value?.cpuUsagePercent ?? 0)
const memoryPercent = computed(() => realtimeMetrics.value?.memoryUsagePercent ?? 0)

const uptimeLabel = computed(() => {
  const totalSeconds = Math.max(0, Math.floor(realtimeMetrics.value?.uptimeSeconds ?? 0))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  return `${hours}h ${minutes}m`
})

const tierTheme = computed<'lime' | 'primary' | 'orange'>(() => {
  switch (recommendation.value?.tier) {
    case 'high':
      return 'lime'
    case 'medium':
      return 'primary'
    default:
      return 'orange'
  }
})

const tierLabels = computed<Record<ComputeTier, { title: string, summary: string }>>(() => ({
  high: {
    title: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.tiers.high.title'),
    summary: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.tiers.high.summary'),
  },
  medium: {
    title: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.tiers.medium.title'),
    summary: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.tiers.medium.summary'),
  },
  low: {
    title: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.tiers.low.title'),
    summary: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.tiers.low.summary'),
  },
}))

const noteLabels = computed<Record<HardwareRecommendationNote, string>>(() => ({
  cuda_ready: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.notes.cuda_ready'),
  vram_high: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.notes.vram_high'),
  vram_limited: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.notes.vram_limited'),
  ram_low: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.notes.ram_low'),
  python_missing: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.notes.python_missing'),
  gpu_missing: t('tamagotchi.settings.pages.system.hardware.sections.recommendation.notes.gpu_missing'),
}))

async function copyDiagnosticJson() {
  if (!staticSnapshot.value)
    return

  copying.value = true
  try {
    const payload = {
      snapshot: staticSnapshot.value,
      webgpu: webgpuCapabilities.value,
      realtime: realtimeMetrics.value,
      recommendation: recommendation.value,
    }
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
    toast.success(t('tamagotchi.settings.pages.system.hardware.actions.copied'))
  }
  catch {
    toast.error(t('tamagotchi.settings.pages.system.hardware.actions.copy-failed'))
  }
  finally {
    copying.value = false
  }
}
</script>

<template>
  <div :class="['flex flex-col gap-4 pb-12']">
    <div :class="['flex flex-wrap items-center justify-between gap-2']">
      <p :class="['text-sm text-neutral-600 dark:text-neutral-300']">
        {{ t('tamagotchi.settings.pages.system.hardware.description') }}
      </p>
      <div :class="['flex items-center gap-2']">
        <Button
          size="sm"
          variant="secondary"
          icon="i-solar:refresh-bold-duotone"
          :label="t('tamagotchi.settings.pages.system.hardware.actions.refresh')"
          :loading="staticLoading"
          @click="hardwareStore.refreshStaticReport()"
        />
        <Button
          size="sm"
          variant="secondary"
          icon="i-solar:copy-line-duotone"
          :label="t('tamagotchi.settings.pages.system.hardware.actions.copy-report')"
          :disabled="!staticSnapshot || copying"
          @click="copyDiagnosticJson"
        />
      </div>
    </div>

    <Alert v-if="staticError" tone="danger">
      {{ staticError }}
    </Alert>
    <Alert v-if="realtimeError" tone="warning">
      {{ realtimeError }}
    </Alert>

    <FieldCheckbox
      v-model="showStageHardwarePill"
      :label="t('tamagotchi.settings.pages.system.hardware.pill.toggle-label')"
      :description="t('tamagotchi.settings.pages.system.hardware.pill.toggle-description')"
    />

    <Section :title="t('tamagotchi.settings.pages.system.hardware.sections.realtime.title')" icon="i-solar:chart-2-bold-duotone">
      <div :class="['grid gap-4 sm:grid-cols-2']">
        <div :class="['flex flex-col gap-2 rounded-lg border border-neutral-200/70 p-3 dark:border-neutral-700/70']">
          <div :class="['flex items-center justify-between text-sm']">
            <span :class="['font-medium']">{{ t('tamagotchi.settings.pages.system.hardware.sections.realtime.cpu-usage') }}</span>
            <span :class="['font-mono text-primary-600 dark:text-primary-400']">{{ cpuPercent.toFixed(1) }}%</span>
          </div>
          <Progress :progress="cpuPercent" />
          <div :class="['text-xs text-neutral-500 dark:text-neutral-400']">
            {{ staticSnapshot?.cpu.model || '-' }} ({{ staticSnapshot?.cpu.cores ?? 0 }} {{ t('tamagotchi.settings.pages.system.hardware.sections.system.cores') }})
          </div>
        </div>

        <div :class="['flex flex-col gap-2 rounded-lg border border-neutral-200/70 p-3 dark:border-neutral-700/70']">
          <div :class="['flex items-center justify-between text-sm']">
            <span :class="['font-medium']">{{ t('tamagotchi.settings.pages.system.hardware.sections.realtime.memory-usage') }}</span>
            <span :class="['font-mono text-primary-600 dark:text-primary-400']">{{ memoryPercent.toFixed(1) }}%</span>
          </div>
          <Progress :progress="memoryPercent" />
          <div :class="['text-xs text-neutral-500 dark:text-neutral-400']">
            {{ realtimeMetrics ? `${formatBytes(realtimeMetrics.memoryUsedBytes)} / ${formatBytes(realtimeMetrics.memoryTotalBytes)}` : '-' }}
          </div>
        </div>
      </div>

      <div :class="['mt-1 flex flex-wrap gap-4 text-xs text-neutral-500 dark:text-neutral-400']">
        <span>{{ t('tamagotchi.settings.pages.system.hardware.sections.realtime.process-rss') }}: <strong :class="['font-mono text-neutral-700 dark:text-neutral-200']">{{ realtimeMetrics ? formatBytes(realtimeMetrics.processRssBytes) : '-' }}</strong></span>
        <span>{{ t('tamagotchi.settings.pages.system.hardware.sections.realtime.uptime') }}: <strong :class="['font-mono text-neutral-700 dark:text-neutral-200']">{{ uptimeLabel }}</strong></span>
      </div>
    </Section>

    <Callout v-if="recommendation" :theme="tierTheme" :label="tierLabels[recommendation.tier].title">
      <div :class="['flex flex-col gap-2 text-sm']">
        <p>{{ tierLabels[recommendation.tier].summary }}</p>
        <div :class="['flex flex-wrap gap-2']">
          <span :class="['inline-flex items-center rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium dark:bg-neutral-800/70']">
            {{ t('tamagotchi.settings.pages.system.hardware.sections.recommendation.ram') }}: {{ recommendation.totalRamGb }} GiB
          </span>
          <span :class="['inline-flex items-center rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium dark:bg-neutral-800/70']">
            {{ t('tamagotchi.settings.pages.system.hardware.sections.recommendation.vram') }}: {{ recommendation.maxVramGb > 0 ? `${recommendation.maxVramGb} GiB` : t('tamagotchi.settings.pages.system.hardware.common.unavailable') }}
          </span>
          <span
            v-for="note in recommendation.notes"
            :key="note"
            :class="['inline-flex items-center rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium dark:bg-neutral-800/70']"
          >
            {{ noteLabels[note] }}
          </span>
        </div>
      </div>
    </Callout>

    <Section :title="t('tamagotchi.settings.pages.system.hardware.sections.system.title')" icon="i-solar:monitor-bold-duotone">
      <div v-if="staticSnapshot" :class="['grid gap-3 text-sm sm:grid-cols-2']">
        <div :class="['flex flex-col gap-1 rounded-lg bg-neutral-100/70 p-3 dark:bg-neutral-800/70']">
          <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">{{ t('tamagotchi.settings.pages.system.hardware.sections.system.os') }}</span>
          <span :class="['font-medium']">{{ staticSnapshot.os.distro }} ({{ staticSnapshot.os.arch }})</span>
          <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">{{ staticSnapshot.os.hostname }} · {{ staticSnapshot.os.release }}</span>
        </div>

        <div :class="['flex flex-col gap-1 rounded-lg bg-neutral-100/70 p-3 dark:bg-neutral-800/70']">
          <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">{{ t('tamagotchi.settings.pages.system.hardware.sections.system.cpu') }}</span>
          <span :class="['font-medium']">{{ staticSnapshot.cpu.model }}</span>
          <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">{{ staticSnapshot.cpu.cores }} {{ t('tamagotchi.settings.pages.system.hardware.sections.system.cores') }} @ {{ staticSnapshot.cpu.speedMHz }} MHz</span>
        </div>

        <div
          v-for="disk in staticSnapshot.disks"
          :key="disk.mountPath"
          :class="['flex flex-col gap-1 rounded-lg bg-neutral-100/70 p-3 dark:bg-neutral-800/70']"
        >
          <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">{{ t('tamagotchi.settings.pages.system.hardware.sections.system.disk') }} ({{ disk.mountPath }})</span>
          <span :class="['font-medium']">{{ formatBytes(disk.availableBytes) }} {{ t('tamagotchi.settings.pages.system.hardware.sections.system.free') }}</span>
          <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">{{ t('tamagotchi.settings.pages.system.hardware.sections.system.total') }}: {{ formatBytes(disk.totalBytes) }}</span>
        </div>
      </div>
    </Section>

    <Section :title="t('tamagotchi.settings.pages.system.hardware.sections.gpu.title')" icon="i-solar:cpu-bolt-bold-duotone">
      <div v-if="staticSnapshot" :class="['flex flex-col gap-2 text-sm']">
        <div
          v-for="(gpu, index) in staticSnapshot.gpus"
          :key="`${gpu.name}-${index}`"
          :class="['flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-100/70 p-3 dark:bg-neutral-800/70']"
        >
          <div :class="['flex flex-col']">
            <span :class="['font-medium']">{{ gpu.name }}</span>
            <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">
              {{ gpu.vendor || gpu.source }}
              <template v-if="gpu.driverVersion"> · Driver {{ gpu.driverVersion }}</template>
            </span>
          </div>
          <div :class="['flex items-center gap-2 text-xs font-medium']">
            <span v-if="gpu.vramBytes" :class="['rounded-full bg-primary-500/15 px-2.5 py-0.5 text-primary-700 dark:text-primary-300']">
              {{ formatBytes(gpu.vramBytes) }}
            </span>
            <span v-if="gpu.cudaAvailable" :class="['rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300']">
              CUDA
            </span>
          </div>
        </div>

        <div v-if="staticSnapshot.gpus.length === 0" :class="['text-neutral-500 dark:text-neutral-400']">
          {{ t('tamagotchi.settings.pages.system.hardware.sections.gpu.none') }}
        </div>

        <div :class="['flex flex-wrap items-center gap-3 rounded-lg border border-neutral-200/70 p-3 text-xs dark:border-neutral-700/70']">
          <span>CUDA: <strong>{{ staticSnapshot.cuda.available ? (staticSnapshot.cuda.cudaVersion || t('tamagotchi.settings.pages.system.hardware.common.available')) : t('tamagotchi.settings.pages.system.hardware.common.unavailable') }}</strong></span>
          <span>WebGPU: <strong>{{ webgpuCapabilities?.supported ? t('tamagotchi.settings.pages.system.hardware.common.available') : t('tamagotchi.settings.pages.system.hardware.common.unavailable') }}</strong></span>
          <span v-if="webgpuCapabilities?.supported">FP16: <strong>{{ webgpuCapabilities.fp16Supported ? t('tamagotchi.settings.pages.system.hardware.common.available') : t('tamagotchi.settings.pages.system.hardware.common.unavailable') }}</strong></span>
          <span v-if="webgpuCapabilities?.estimatedVRAM">WebGPU Est. VRAM: <strong>{{ formatBytes(webgpuCapabilities.estimatedVRAM) }}</strong></span>
        </div>
      </div>
    </Section>

    <Section :title="t('tamagotchi.settings.pages.system.hardware.sections.runtimes.title')" icon="i-solar:code-bold-duotone">
      <div v-if="staticSnapshot" :class="['grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3']">
        <div
          v-for="runtime in staticSnapshot.runtimes"
          :key="runtime.id"
          :class="['flex items-center justify-between gap-2 rounded-lg bg-neutral-100/70 p-3 dark:bg-neutral-800/70']"
        >
          <div :class="['flex flex-col']">
            <span :class="['font-medium']">{{ runtime.name }}</span>
            <span :class="['text-xs text-neutral-500 dark:text-neutral-400']">
              {{ runtime.version || (runtime.available ? t('tamagotchi.settings.pages.system.hardware.common.available') : t('tamagotchi.settings.pages.system.hardware.common.not-installed')) }}
              <template v-if="runtime.detail"> · {{ runtime.detail }}</template>
            </span>
          </div>
          <span
            :class="[
              'size-2.5 shrink-0 rounded-full',
              runtime.available ? 'bg-emerald-500' : 'bg-neutral-300 dark:bg-neutral-600',
            ]"
          />
        </div>
      </div>
    </Section>
  </div>
</template>

<route lang="yaml">
meta:
  layout: settings
  titleKey: tamagotchi.settings.pages.system.hardware.title
  subtitleKey: settings.title
  stageTransition:
    name: slide
</route>
