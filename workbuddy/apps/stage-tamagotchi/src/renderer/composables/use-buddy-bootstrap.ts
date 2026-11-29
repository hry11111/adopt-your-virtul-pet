import { useElectronEventaInvoke } from '@proj-airi/electron-vueuse'
import { useConsciousnessStore } from '@proj-airi/stage-ui/stores/modules/consciousness'
import { useHearingStore } from '@proj-airi/stage-ui/stores/modules/hearing'
import { useSpeechStore } from '@proj-airi/stage-ui/stores/modules/speech'
import { useProviderConfigStore } from '@proj-airi/stage-ui/stores/providers/config'

import { electronBuddyLocalConfig } from '../../shared/eventa/buddy'

export function useBuddyBootstrap() {
  const localConfig = useElectronEventaInvoke(electronBuddyLocalConfig)
  const providers = useProviderConfigStore()
  const consciousness = useConsciousnessStore()
  const hearing = useHearingStore()
  const speech = useSpeechStore()
  return async () => {
    const local = await localConfig()
    if (!local)
      return false
    const config = { baseUrl: `http://127.0.0.1:${local.port}/v1/`, apiKey: local.token, api: 'chat-completions' }
    for (const [id, definition] of [
      ['buddy-chat', 'openai-compatible'],
      ['buddy-hearing', 'app-local-audio-transcription'],
      ['buddy-speech', 'app-local-audio-speech'],
    ]) {
      providers.ensureProvider(id, definition, config)
      await providers.updateProviderConfig(id, config, 'configured')
      providers.markProviderAdded(id)
    }
    if (!consciousness.activeProvider || consciousness.activeProvider === 'buddy-chat') {
      consciousness.activeProvider = 'buddy-chat'
      consciousness.activeModel = local.model
    }
    if (!hearing.activeTranscriptionProvider || hearing.activeTranscriptionProvider === 'buddy-hearing') {
      hearing.activeTranscriptionProvider = 'buddy-hearing'
      hearing.activeTranscriptionModel = 'sensevoice'
    }
    if (speech.activeSpeechProvider === 'speech-noop' || speech.activeSpeechProvider === 'buddy-speech') {
      speech.activeSpeechProvider = 'buddy-speech'
      speech.activeSpeechModel = 'buddy-vits'
      speech.activeSpeechVoiceId = 'lively'
    }
    return true
  }
}
