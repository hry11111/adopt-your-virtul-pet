export type Persona = 'lively' | 'quiet' | 'clingy' | 'tsundere' | 'rational'
export type Mode = 'companion' | 'focus' | 'sleep'
export type Expression = 'neutral' | 'happy' | 'curious' | 'sleepy' | 'caring' | 'listening' | 'thinking' | 'talking'

export interface Observation {
  atMs: number
  faces: number
  smile: number
  eyesClosed: number
}

export interface Reaction {
  expression: Expression
  action: 'idle' | 'bounce' | 'lean' | 'curl' | 'wave'
  message: string
}

/** Owns one companion's transient observations and interruption policy. */
export class Companion {
  persona: Persona = 'lively'
  mode: Mode = 'companion'
  expression: Expression = 'neutral'
  perceptionEnabled = false
  state: 'unknown' | 'present' | 'smiling' | 'eyes-closed' = 'unknown'

  private candidate = 'present'
  private candidateSinceMs = 0
  private quietUntilMs = 0
  private lastObservationMs = -Infinity

  observeVoice(tag: string, atMs: number): Reaction | undefined {
    if (this.mode !== 'companion' || atMs < this.quietUntilMs)
      return
    const cue = tag.replaceAll('<|', '').replaceAll('|>', '').toUpperCase()
    if (!['HAPPY', 'SAD', 'ANGRY', 'FEARFUL', 'SURPRISED'].includes(cue))
      return
    this.quietUntilMs = atMs + 45_000
    const reaction: Reaction = cue === 'HAPPY'
      ? { ...this.touch(), message: '' }
      : { expression: cue === 'SURPRISED' ? 'curious' : 'caring', action: 'lean', message: '' }
    this.expression = reaction.expression
    return reaction
  }

  private clearObservation() {
    this.state = 'unknown'
    this.candidate = 'present'
    this.candidateSinceMs = 0
  }

  observe(observation: Observation): Reaction | undefined {
    const { atMs, faces, smile, eyesClosed } = observation
    if (!this.perceptionEnabled || faces !== 1 || !Number.isFinite(atMs)
      || !Number.isFinite(smile) || !Number.isFinite(eyesClosed)) {
      this.clearObservation()
      return
    }
    if (atMs < this.lastObservationMs)
      this.clearObservation()
    this.lastObservationMs = atMs
    const candidate = eyesClosed > 0.75 ? 'eyes-closed' : smile > 0.65 ? 'smiling' : 'present'
    if (candidate !== this.candidate) {
      this.candidate = candidate
      this.candidateSinceMs = atMs
    }
    this.state = 'present'
    const durationMs = candidate === 'eyes-closed' ? 3500 : 1200
    if (candidate === 'present' || atMs - this.candidateSinceMs < durationMs)
      return
    this.state = candidate
    if (this.mode !== 'companion' || atMs < this.quietUntilMs)
      return
    this.quietUntilMs = atMs + 45_000
    const reaction = candidate === 'smiling'
      ? this.touch()
      : { expression: 'caring' as const, action: 'lean' as const, message: '看到你闭了一会儿眼睛，要一起歇一小会儿吗？' }
    this.expression = reaction.expression
    return reaction
  }

  setPerception(enabled: boolean) {
    this.perceptionEnabled = enabled
    if (!enabled) {
      this.clearObservation()
      this.lastObservationMs = -Infinity
    }
  }

  setMode(mode: Mode) {
    this.mode = mode
    this.expression = mode === 'sleep' ? 'sleepy' : 'neutral'
  }

  correct(atMs: number) {
    this.clearObservation()
    this.quietUntilMs = atMs + 300_000
    this.expression = 'neutral'
  }

  touch(): Reaction {
    if (this.mode === 'sleep')
      return { expression: 'sleepy', action: 'curl', message: '' }
    const reactions: Record<Persona, Reaction> = {
      lively: { expression: 'happy', action: 'bounce', message: '喵！接住你的开心啦，要击个掌吗？' },
      quiet: { expression: 'happy', action: 'lean', message: '嗯，我在这里陪你。' },
      clingy: { expression: 'happy', action: 'lean', message: '嘿嘿，又被你发现我在看你啦。再摸一下嘛？' },
      tsundere: { expression: 'happy', action: 'wave', message: '才、才没有一直等你摸我呢……再一下也可以。' },
      rational: { expression: 'happy', action: 'wave', message: '收到互动信号，今日陪伴能量加一。' },
    }
    const reaction = { ...reactions[this.persona] }
    if (this.mode === 'focus')
      reaction.message = ''
    this.expression = reaction.expression
    return reaction
  }
}
