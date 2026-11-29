<script setup lang="ts">
import type { MocapEngine } from '@proj-airi/model-driver-mediapipe'

import type { Mode, Persona, Reaction } from '../../libs/buddy/companion'

import { errorMessageFrom } from '@moeru/std'
import { Button, FieldInput, Range, Select } from '@proj-airi/ui'
import { useLocalStorage, useRafFn } from '@vueuse/core'
import { computed, inject, onMounted, onScopeDispose, reactive, ref, shallowRef, toRaw, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { openBuddyActivity } from '../../libs/buddy/activities'
import { CameraCapture } from '../../libs/buddy/camera'
import { Companion } from '../../libs/buddy/companion'
import { buddyHostKey } from '../../libs/buddy/host'
import { LcdRenderer } from '../../libs/buddy/lcd-renderer'
import { toggleBuddyMicrophone } from '../../libs/buddy/microphone'
import { BUDDY_CAPTION_HEIGHT, BuddyMovement, BuddyToolbar } from '../../libs/buddy/movement'
import { useCharacterStore } from '../../stores/character'
import { useChatStore } from '../../stores/chat'
import { useChatSessionStore } from '../../stores/chat/session-store'
import { useAiriCardStore } from '../../stores/modules/airi-card'
import { useHearingStore } from '../../stores/modules/hearing'
import { useSpeechStore } from '../../stores/modules/speech'
import { useSettingsAudioDevice } from '../../stores/settings/audio-device'
import { useSpeechOutputControlStore } from '../../stores/speech-output-control'
import { useVoiceStore } from '../../stores/voice'

const props = defineProps<{ speaking: boolean, mouth: number, thinking: boolean, caption: string, paused?: boolean }>()
const emit = defineEmits<{ ready: [], error: [error: Error] }>()
const { t } = useI18n()
const canvas = ref<HTMLCanvasElement>()
const container = ref<HTMLElement>()
const video = ref<HTMLVideoElement>()
const engine = shallowRef<MocapEngine>()
const pet = reactive(new Companion())
const persona = useLocalStorage<Persona>('buddy/persona', 'lively')
const mode = useLocalStorage<Mode>('buddy/mode', 'companion')
const activity = useLocalStorage('buddy/activity', 0.7)
const closeness = useLocalStorage('buddy/closeness', 0.6)
const talkativeness = useLocalStorage('buddy/talkativeness', 0.5)
const memories = useLocalStorage('buddy/memories', '')
const cardId = useLocalStorage('buddy/card-id', '')
const panel = ref(false)
const host = inject(buddyHostKey, undefined)
const size = useLocalStorage('buddy/size', 0.65)
const roaming = useLocalStorage('buddy/roaming', true)
const hovered = ref(false)
const focused = ref(false)
const controlsVisible = ref(false)
const walking = ref(false)
const toolbar = new BuddyToolbar()
const movement = new BuddyMovement()
const webPosition = reactive({ x: 0, y: 0 })
let pointer: { x: number, y: number } | undefined
let dragged = false
let moving = false
let lastMove = 0
const canvasStyle = computed(() => host
  ? undefined
  : {
      width: `min(90vw, ${440 * size.value}px)`,
      height: `min(100%, ${586 * size.value}px)`,
      position: 'absolute' as const,
      left: '50%',
      top: '50%',
      transform: `translate(calc(-50% + ${webPosition.x}px), calc(-50% + ${webPosition.y}px))`,
    })

function revealControls() {
  toolbar.reveal(performance.now())
}

const interactionError = ref('')
const openingToolbox = ref(false)
const openingGame = ref(false)
async function openGame() {
  if (openingGame.value)
    return
  openingGame.value = true
  interactionError.value = ''
  try {
    await openBuddyActivity('game', host ? () => host.openGame() : undefined, (url, target) => window.open(url, target))
  }
  catch {
    interactionError.value = t('buddy.game-failed')
    panel.value = true
  }
  finally {
    openingGame.value = false
  }
}
async function openToolbox() {
  if (openingToolbox.value)
    return
  openingToolbox.value = true
  try {
    await openBuddyActivity('toolbox', host ? () => host.openToolbox() : undefined, (url, target) => window.open(url, target))
  }
  catch (error) {
    interactionError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
    panel.value = true
  }
  finally {
    openingToolbox.value = false
  }
}

function pointerDown(event: PointerEvent) {
  if (event.button !== 0)
    return
  pointer = { x: event.clientX, y: event.clientY }
  dragged = false
  canvas.value?.setPointerCapture(event.pointerId)
  revealControls()
}

function moveWeb(dx: number, dy: number) {
  const width = container.value?.clientWidth ?? 0
  const height = container.value?.clientHeight ?? 0
  const limitX = Math.max(0, (width - (canvas.value?.clientWidth ?? width)) / 2)
  const limitY = Math.max(0, (height - (canvas.value?.clientHeight ?? height)) / 2)
  webPosition.x = Math.max(-limitX, Math.min(limitX, webPosition.x + dx))
  webPosition.y = Math.max(-limitY, Math.min(limitY, webPosition.y + dy))
}

function pointerMove(event: PointerEvent) {
  revealControls()
  if (!pointer)
    return
  const dx = event.clientX - pointer.x
  const dy = event.clientY - pointer.y
  if (!dragged && Math.hypot(dx, dy) < 6)
    return
  dragged = true
  pointer = { x: event.clientX, y: event.clientY }
  if (host) {
    pointer = undefined
    canvas.value?.releasePointerCapture(event.pointerId)
    void host.drag()
  }
  else {
    moveWeb(dx, dy)
  }
}
const cameraEnabled = ref(false)
const cameraLoading = ref(false)
const cameraError = ref('')

const faces = ref(0)
const smile = ref(0)
const bubble = ref('')
const text = ref('')
const lastObservedAtMs = ref(0)
const devices = useSettingsAudioDevice()
const hearing = useHearingStore()
const voice = useVoiceStore()
const chat = useChatStore()
const sessions = useChatSessionStore()
const cards = useAiriCardStore()
const character = useCharacterStore()
const speech = useSpeechOutputControlStore()
const speechModule = useSpeechStore()
let renderer: LcdRenderer | undefined
let bubbleTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false
let cameraGeneration = 0
let syncingCard: Promise<void> = Promise.resolve()

const personas = computed(() => ['lively', 'quiet', 'clingy', 'tsundere', 'rational'].map(value => ({ value: value as Persona, label: t(`buddy.persona.${value}`) })))
const modes = computed(() => ['companion', 'focus', 'sleep'].map(value => ({ value: value as Mode, label: t(`buddy.mode.${value}`) })))
const expression = computed(() => props.speaking ? 'talking' : voice.state?.phase === 'capturing' ? 'listening' : props.thinking ? 'thinking' : pet.expression)
const shownCaption = computed(() => props.caption || bubble.value || voice.transcript?.corrected.text || '')

function showReaction(reaction: Reaction) {
  renderer?.react(reaction.action)
  pet.expression = reaction.expression
  bubble.value = reaction.message
  clearTimeout(bubbleTimer)
  bubbleTimer = setTimeout(() => {
    bubble.value = ''
    pet.expression = mode.value === 'sleep' ? 'sleepy' : 'neutral'
  }, 6000)
  if (reaction.message && mode.value === 'companion' && !props.speaking && !props.thinking) {
    void character.emitTextOutput(reaction.message).catch((error) => {
      interactionError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
    })
  }
}

function touch() {
  revealControls()
  if (dragged)
    return
  showReaction(pet.touch())
}

const capture = new CameraCapture(
  () => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15 } }, audio: false }),
  {
    async start(stream) {
      const generation = cameraGeneration
      const target = video.value
      if (!target)
        throw new Error(t('buddy.camera-unavailable'))
      target.srcObject = stream as MediaStream
      await target.play()
      const { createMediaPipeBackend, createMocapEngine } = await import('@proj-airi/model-driver-mediapipe')
      if (generation !== cameraGeneration)
        return
      const next = createMocapEngine(createMediaPipeBackend(), {
        enabled: { face: true, pose: false, hands: false },
        hz: { face: 8, pose: 0, hands: 0 },
        maxPeople: 1,
        detectBystanders: true,
      })
      await next.init()
      if (generation !== cameraGeneration)
        return
      engine.value = next
      pet.setPerception(true)
      next.start({ getFrame: () => target }, (state) => {
        if (generation !== cameraGeneration)
          return
        const shapes = state.face?.blendshapes ?? {}
        faces.value = state.face?.faceCount ?? 0
        smile.value = ((shapes.mouthSmileLeft ?? 0) + (shapes.mouthSmileRight ?? 0)) / 2
        lastObservedAtMs.value = state.t
        const reaction = pet.observe({ atMs: state.t, faces: faces.value, smile: smile.value, eyesClosed: ((shapes.eyeBlinkLeft ?? 0) + (shapes.eyeBlinkRight ?? 0)) / 2 })
        if (reaction && !props.speaking && !props.thinking)
          showReaction(reaction)
      }, { onError: (error) => {
        cameraError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
        stopCamera()
      } })
    },
    stop() {
      engine.value?.stop()
      engine.value?.resetState()
      engine.value = undefined
      if (video.value) {
        video.value.pause()
        video.value.srcObject = null
      }
    },
  },
)

function stopCamera() {
  cameraGeneration++
  cameraEnabled.value = false
  capture.stop()
  pet.setPerception(false)
  faces.value = 0
  smile.value = 0
}

async function toggleCamera() {
  if (cameraEnabled.value || cameraLoading.value) {
    stopCamera()
    return
  }
  cameraError.value = ''
  cameraLoading.value = true
  cameraEnabled.value = true
  try {
    await capture.start()
  }
  catch (error) {
    cameraError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
    stopCamera()
  }
  finally {
    cameraLoading.value = false
  }
}

async function toggleMicrophone() {
  try {
    await toggleBuddyMicrophone(devices, hearing, voice)
  }
  catch (error) {
    interactionError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
  }
}

async function stopSpeaking() {
  bubble.value = ''
  await speech.requestStopSpeaking({ reason: 'manual-all' }).catch((error) => {
    interactionError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
  })
}

async function send() {
  const message = text.value.trim()
  if (!message || chat.sending)
    return
  interactionError.value = ''
  try {
    await syncingCard
    await chat.send({ text: message, sessionId: sessions.activeSessionId })
    text.value = ''
  }
  catch (error) {
    interactionError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
  }
}

function correct() {
  pet.correct(lastObservedAtMs.value)
  bubble.value = t('buddy.correction-accepted')
}

function syncCard() {
  if (!cards.ready || disposed)
    return
  syncingCard = syncingCard.catch(() => {}).then(async () => {
    if (disposed)
      return
    const existing = cards.getCard(cardId.value)
    const base = existing ?? cards.builtInCard
    const systemPrompt = [t('buddy.system-prompt'), t(`buddy.personality-prompt.${persona.value}`), t('buddy.preferences-prompt', { activity: activity.value, closeness: closeness.value, talkativeness: talkativeness.value }), memories.value ? t('buddy.memory-prompt', { memory: memories.value }) : ''].join('\n\n')
    const voiceProfiles = { lively: { rate: 1.12, pitch: 1.1 }, quiet: { rate: 0.85, pitch: 0.95 }, clingy: { rate: 0.95, pitch: 1.12 }, tsundere: { rate: 1.04, pitch: 1.04 }, rational: { rate: 0.98, pitch: 0.9 } }
    const updated = {
      ...toRaw(base),
      name: 'Buddy',
      systemPrompt,
      extensions: { ...base.extensions, airi: { ...base.extensions.airi, modules: {
        ...base.extensions.airi.modules,
        speech: { ...base.extensions.airi.modules.speech, ...voiceProfiles[persona.value], ...(speechModule.activeSpeechProvider === 'buddy-speech' ? { voice_id: persona.value } : {}) },
      } } },
    }
    if (!existing)
      cardId.value = await cards.addCard(updated, 'scratch')
    else
      await cards.updateCard(cardId.value, updated)
    if (cards.activeCardId !== cardId.value)
      await cards.activateCard(cardId.value)
  })
  void syncingCard.catch((error) => {
    interactionError.value = errorMessageFrom(error) ?? t('buddy.operation-failed')
  })
}

watch([persona, activity, closeness, talkativeness, memories, () => cards.ready, () => speechModule.activeSpeechProvider], () => {
  pet.persona = persona.value
  syncCard()
}, { immediate: true })
watch(mode, (next) => {
  pet.setMode(next)
  if (next === 'sleep') {
    stopCamera()
    devices.enabled = false
    devices.off = true
    voice.endCall()
    void voice.stopListening()
    void stopSpeaking()
  }
}, { immediate: true })

watch(() => hearing.lastVoiceCue, (cue) => {
  if (!cue || !devices.listening)
    return
  const reaction = pet.observeVoice(cue.tag, cue.atMs)
  if (reaction)
    showReaction(reaction)
})
watch(() => devices.listening, (listening) => {
  if (!listening)
    hearing.lastVoiceCue = undefined
})

useRafFn(({ delta }) => {
  if (canvas.value && renderer && !props.paused)
    renderer.draw(canvas.value, delta, expression.value, props.mouth, activity.value, walking.value)
  const now = performance.now()
  const nearby = host ? host.nearby() : hovered.value
  if (nearby)
    toolbar.reveal(now)
  controlsVisible.value = toolbar.visible(now, panel.value || focused.value)
  host?.controls(controlsVisible.value)
  if (now - lastMove < 100)
    return
  lastMove = now
  const step = movement.step(now, roaming.value && mode.value === 'companion', nearby || panel.value || focused.value || !!pointer || props.speaking || props.thinking || !!props.paused, activity.value)
  walking.value = !!(step.x || step.y)
  if ((!step.x && !step.y) || moving)
    return
  if (host) {
    moving = true
    void host.move(step.x, step.y, size.value).catch(() => {}).finally(() => moving = false)
  }
  else {
    moveWeb(step.x, step.y)
  }
})
watch(size, (value) => {
  if (host)
    void host.resize(value)
  else
    moveWeb(0, 0)
})

onMounted(async () => {
  if (host)
    await host.resize(size.value)
  const image = new Image()
  const standingImage = new Image()
  image.src = new URL('./assets/buddy-flat.png', import.meta.url).href
  standingImage.src = new URL('./assets/buddy-standing.png', import.meta.url).href
  try {
    await Promise.all([image.decode(), standingImage.decode()])
    if (disposed)
      return
    renderer = new LcdRenderer(image, standingImage)
    emit('ready')
  }
  catch (error) {
    emit('error', new Error(errorMessageFrom(error)))
  }
})
onScopeDispose(() => {
  disposed = true
  clearTimeout(bubbleTimer)
  stopCamera()
})
defineExpose({ canvasElement: () => canvas.value })
</script>

<template>
  <div :class="['relative h-full w-full flex flex-col', 'select-none']" @focusin="focused = ($event.target as Element)?.matches(':focus-visible') ?? false" @focusout="focused = false" @pointerdown="focused = false">
    <div :style="{ height: `${BUDDY_CAPTION_HEIGHT}px` }" :class="['flex shrink-0 items-end px-3 pb-3 pt-2']">
      <div v-if="shownCaption" data-ambient-light-opaque :class="['max-h-full w-full overflow-y-auto break-words', 'rounded-2xl bg-neutral-50/95 p-3 text-sm text-neutral-800 shadow-md dark:bg-neutral-900/95 dark:text-neutral-100']" aria-live="polite" tabindex="0" @pointerdown.stop>
        {{ shownCaption }}
      </div>
    </div>
    <div ref="container" :class="['relative min-h-0 w-full flex-1']">
      <canvas ref="canvas" :class="['absolute inset-0 block h-full w-full touch-none']" :style="canvasStyle" :aria-label="t('buddy.touch')" role="button" tabindex="0" @pointerenter="hovered = true" @pointerleave="hovered = false" @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointer = undefined" @pointercancel="pointer = undefined" @click="touch" @keydown.enter="touch" />
      <video ref="video" muted playsinline :class="['pointer-events-none absolute h-px w-px opacity-0']" />
      <div v-show="controlsVisible" data-ambient-light-opaque :class="['absolute bottom-4 left-3 right-3', 'flex flex-col gap-2 transition-opacity duration-200']" @pointerdown.stop @pointerenter="hovered = true" @pointerleave="hovered = false">
        <div v-if="panel" :class="['max-h-75 overflow-auto rounded-2xl p-4', 'bg-neutral-50/95 text-neutral-800 shadow-lg dark:bg-neutral-900/95 dark:text-neutral-100', 'flex flex-col gap-3 text-sm']">
          <Select v-model="persona" :options="personas" :aria-label="t('buddy.personality')" />
          <Select v-model="mode" :options="modes" :aria-label="t('buddy.mode-label')" />
          <label>{{ t('buddy.size') }} · {{ Math.round(size * 100) }}%<Range v-model="size" :min="0.65" :max="1.6" :step="0.05" /></label>
          <label :class="['flex items-center gap-2']"><input v-model="roaming" type="checkbox">{{ t('buddy.roaming') }}</label>
          <label>{{ t('buddy.activity') }}<Range v-model="activity" :min="0" :max="1" :step="0.1" /></label>
          <label>{{ t('buddy.talkativeness') }}<Range v-model="talkativeness" :min="0" :max="1" :step="0.1" /></label>
          <label>{{ t('buddy.closeness') }}<Range v-model="closeness" :min="0" :max="1" :step="0.1" /></label>
          <FieldInput v-model="memories" :label="t('buddy.memory')" :single-line="false" :placeholder="t('buddy.memory-placeholder')" />
          <Button @click="memories = ''">
            {{ t('buddy.clear-memory') }}
          </Button>
          <div v-if="cameraEnabled" :class="['text-xs opacity-70']">
            {{ t('buddy.observation', { faces, smile: Math.round(smile * 100) }) }}
          </div>
          <Button v-if="cameraEnabled" @click="correct">
            {{ t('buddy.correct') }}
          </Button>
          <p v-if="cameraError || devices.error || voice.error || interactionError" role="alert" :class="['text-xs text-red-600 dark:text-red-300']">
            {{ cameraError || devices.error || voice.error || interactionError }}
          </p>
          <form :class="['flex flex-col gap-2']" @submit.prevent="send">
            <FieldInput v-model="text" :placeholder="t('buddy.message-placeholder')" :aria-label="t('buddy.message-placeholder')" />
            <Button type="submit" :disabled="!text.trim() || chat.sending">
              {{ t('buddy.send') }}
            </Button>
          </form>
        </div>
        <div :class="['flex flex-wrap items-center justify-center gap-1 rounded-2xl p-2', 'bg-neutral-50/95 shadow-md dark:bg-neutral-900/95']">
          <Button shape="circle" :aria-label="t('buddy.game')" :title="t('buddy.game')" :disabled="openingGame" @click="openGame">
            <span :class="['i-solar:gamepad-linear text-lg']" />
          </Button>
          <Button shape="circle" :aria-label="t('buddy.toolbox')" :title="t('buddy.toolbox')" :disabled="openingToolbox" @click="openToolbox">
            <span :class="['i-solar:widget-2-linear text-lg']" />
          </Button>
          <Button shape="circle" :aria-label="t('buddy.panel')" :aria-expanded="panel" @click="panel = !panel">
            <span :class="['i-solar:settings-linear text-lg']" />
          </Button>
          <Button shape="circle" :aria-label="t('buddy.camera')" :aria-pressed="cameraEnabled" :color="cameraEnabled ? 'green' : 'neutral'" @click="toggleCamera">
            <span :class="[cameraLoading ? 'i-solar:hourglass-linear' : 'i-solar:camera-linear', 'text-lg']" />
          </Button>
          <Button shape="circle" :aria-label="t('buddy.microphone')" :aria-pressed="devices.listening" :color="devices.listening ? 'green' : 'neutral'" @click="toggleMicrophone">
            <span :class="['i-solar:microphone-linear text-lg']" />
          </Button>
          <Button shape="circle" :aria-label="t('buddy.stop')" @click="stopSpeaking">
            <span :class="['i-solar:stop-linear text-lg']" />
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
