<script setup lang="ts">
import { errorMessageFrom } from '@moeru/std'
import { WidgetStage } from '@proj-airi/stage-ui/components/scenes'
import { useVoiceListening } from '@proj-airi/stage-ui/composables/voice-input-mode'
import { useConsciousnessStore } from '@proj-airi/stage-ui/stores/modules/consciousness'
import { useHearingStore } from '@proj-airi/stage-ui/stores/modules/hearing'
import { useSpeechStore } from '@proj-airi/stage-ui/stores/modules/speech'
import { useProviderConfigStore } from '@proj-airi/stage-ui/stores/providers/config'
import { onMounted, ref } from 'vue'

const providers = useProviderConfigStore()
const consciousness = useConsciousnessStore()
const hearing = useHearingStore()
const speech = useSpeechStore()
const ready = ref(false)
const loading = ref(false)
const error = ref('')
useVoiceListening({ continuous: () => true })

async function connect() {
  loading.value = true
  error.value = ''
  try {
    const response = await fetch('/api/buddy/config', { cache: 'no-store' })
    if (!response.ok)
      throw new Error(`模型服务配置失败（HTTP ${response.status}），请检查服务器的 CNB 环境变量。`)
    const local = await response.json()
    const config = { baseUrl: new URL('/v1/', location.origin).href, apiKey: local.token, api: 'chat-completions' }
    for (const [id, definition] of [
      ['buddy-chat', 'openai-compatible'],
      ['buddy-hearing', 'app-local-audio-transcription'],
      ['buddy-speech', 'app-local-audio-speech'],
    ]) {
      providers.ensureProvider(id, definition, config)
      await providers.updateProviderConfig(id, config, 'configured')
      providers.markProviderAdded(id)
    }
    consciousness.activeProvider = 'buddy-chat'
    consciousness.activeModel = local.model
    hearing.activeTranscriptionProvider = 'buddy-hearing'
    hearing.activeTranscriptionModel = 'sensevoice'
    speech.activeSpeechProvider = 'buddy-speech'
    speech.activeSpeechModel = 'buddy-vits'
    speech.activeSpeechVoiceId = 'lively'
    ready.value = true
  }
  catch (cause) {
    error.value = errorMessageFrom(cause) ?? '连接失败，请重试。'
  }
  finally {
    loading.value = false
  }
}

onMounted(connect)
</script>

<template>
  <main class="h-100dvh w-full overflow-hidden bg-neutral-50 dark:bg-neutral-950">
    <div class="pointer-events-none absolute left-6 top-5 z-10">
      <h1 class="text-xl font-bold">
        Buddy · 液晶脸猫猫
      </h1>
      <p class="mt-1 text-sm opacity-60">
        点击猫猫互动 · 在设置中选择人格 · 主动开启摄像头与麦克风
      </p>
    </div>
    <WidgetStage v-if="ready" buddy class="h-full w-full" />
    <div v-else class="h-full flex flex-col items-center justify-center gap-4" role="status">
      <p>{{ error || '正在连接猫猫…' }}</p>
      <button v-if="error" :disabled="loading" class="rounded-lg bg-teal-700 px-4 py-2 text-white" @click="connect">
        重新连接
      </button>
    </div>
  </main>
</template>

<route lang="yaml">
meta:
  layout: plain
  onboarding: false
</route>
