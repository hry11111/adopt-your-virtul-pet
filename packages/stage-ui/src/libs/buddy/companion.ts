import type {
  BehaviorSliders,
  CompanionMode,
  ExplicitUserFeedback,
  ObservableCues,
  PersonalityId,
  PersonalityProfile,
  TentativeMood,
} from './types'

/** 五类预设人格行为包 */
export const PERSONALITY_PROFILES: Record<PersonalityId, PersonalityProfile> = {
  lively: {
    id: 'lively',
    name: '活泼好动',
    speakingStyle: '元气明快、好奇心强',
    speechRate: 1.12,
    motionAmplitude: 1.2,
    proactiveFrequency: 0.8,
    approachDistance: 0.8,
    comfortStyle: '轻快转移注意力并积极陪伴',
    defaultExpression: 'happy',
    signatureActions: ['ear_twitch', 'tail_wag', 'hop'],
  },
  gentle: {
    id: 'gentle',
    name: '文静温柔',
    speakingStyle: '轻声细语、柔和共情',
    speechRate: 0.94,
    motionAmplitude: 0.75,
    proactiveFrequency: 0.45,
    approachDistance: 0.65,
    comfortStyle: '安静倾听并给予温和安抚',
    defaultExpression: 'caring',
    signatureActions: ['slow_blink', 'head_tilt'],
  },
  clingy: {
    id: 'clingy',
    name: '戏剧化黏人',
    speakingStyle: '高浓度关注与撒娇感，绝不以责备或惩罚维持互动',
    speechRate: 1.0,
    motionAmplitude: 1.05,
    proactiveFrequency: 0.85,
    approachDistance: 0.95,
    comfortStyle: '贴近陪伴与夸张撒娇逗笑',
    defaultExpression: 'shy',
    signatureActions: ['lean_in', 'tail_curl'],
  },
  tsundere: {
    id: 'tsundere',
    name: '傲娇吐槽',
    speakingStyle: '嘴硬心软、适度吐槽但保留关心',
    speechRate: 1.05,
    motionAmplitude: 0.95,
    proactiveFrequency: 0.55,
    approachDistance: 0.5,
    comfortStyle: '嘴上嫌弃但主动递出关心',
    defaultExpression: 'tsundere',
    signatureActions: ['look_away', 'ear_flatten'],
  },
  rational: {
    id: 'rational',
    name: '理性管家',
    speakingStyle: '条理清晰、克制高效',
    speechRate: 1.0,
    motionAmplitude: 0.65,
    proactiveFrequency: 0.35,
    approachDistance: 0.45,
    comfortStyle: '简短确认需求并提供务实建议',
    defaultExpression: 'idle',
    signatureActions: ['nod', 'scan_blink'],
  },
}

export const DEFAULT_BEHAVIOR_SLIDERS: BehaviorSliders = {
  activity: 60,
  chattiness: 50,
  closeness: 65,
}

/**
 * 基于可观察线索与用户纠偏生成暂时情绪判断。
 * 信号质量不足、多人/嘈杂环境或存在用户拒绝对话反馈时保持保守策略。
 */
export function inferTentativeMood(
  cues: ObservableCues,
  feedback?: ExplicitUserFeedback,
): TentativeMood {
  if (feedback === 'do_not_disturb' || feedback === 'stop_talking') {
    return 'wants_quiet'
  }
  if (feedback === 'not_angry' || feedback === 'misunderstood') {
    return 'unknown'
  }
  if (!cues.userPresent || cues.signalQuality !== 'good') {
    return 'unknown'
  }
  if (cues.smiling || cues.audioEventTags.includes('laughter')) {
    return 'likely_happy'
  }
  if (cues.audioEventTags.includes('angry') || cues.audioEventTags.includes('sigh')) {
    return 'likely_irritable'
  }
  return 'unknown'
}

/**
 * 判断当前运行模式是否允许主动关怀打扰。
 * 休眠模式禁止主动打扰；专注模式仅允许极低频重要提醒；陪伴模式按滑杆调节。
 */
export function canInitiateProactiveCare(
  mode: CompanionMode,
  sliders: BehaviorSliders,
  feedback?: ExplicitUserFeedback,
): boolean {
  if (feedback === 'do_not_disturb' || feedback === 'stop_talking') {
    return false
  }
  if (mode === 'sleep') {
    return false
  }
  if (mode === 'focus') {
    return sliders.chattiness >= 80 && sliders.activity >= 80
  }
  return sliders.chattiness > 15
}
