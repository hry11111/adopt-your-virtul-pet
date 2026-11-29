/**
 * WorkBuddy液晶脸机械猫桌宠核心类型定义。
 * 对应三大运行模式、五类人格配置、三层情绪判断机制及液晶脸状态枚举。
 */

/** 桌宠三大运行模式 */
export type CompanionMode = 'companion' | 'focus' | 'sleep'

/** 五类预设人格 */
export type PersonalityId = 'lively' | 'gentle' | 'clingy' | 'tsundere' | 'rational'

/** 用户可调的三个行为滑杆(0-100) */
export interface BehaviorSliders {
  /** 活跃程度 */
  activity: number
  /** 话多程度 */
  chattiness: number
  /** 亲近程度 */
  closeness: number
}

/** 液晶脸实时绘制表情状态 */
export type LcdExpressionState
  = | 'idle'
    | 'curious'
    | 'happy'
    | 'listening'
    | 'thinking'
    | 'caring'
    | 'tsundere'
    | 'shy'
    | 'sleepy'
    | 'offline'

/** 结构化人格行为包 */
export interface PersonalityProfile {
  id: PersonalityId
  name: string
  speakingStyle: string
  speechRate: number
  motionAmplitude: number
  proactiveFrequency: number
  approachDistance: number
  comfortStyle: string
  defaultExpression: LcdExpressionState
  signatureActions: string[]
}

/** 第一层：可观察线索(来自MediaPipe视觉低频采样与SenseVoice声音事件标签) */
export interface ObservableCues {
  userPresent: boolean
  headDirection?: 'center' | 'left' | 'right' | 'away'
  smiling?: boolean
  eyesClosed?: boolean
  speechDetected: boolean
  /** SenseVoice保留的原始情感/声音事件标签(如laugh/sigh/angry等) */
  audioEventTags: string[]
  signalQuality: 'good' | 'low_light' | 'multi_person' | 'noisy'
  timestamp: number
}

/** 第二层：暂时情绪判断(严格区分线索与真实心理状态) */
export type TentativeMood = 'likely_happy' | 'likely_irritable' | 'wants_quiet' | 'unknown'

/** 第三层：用户明确反馈(最高优先级纠偏) */
export type ExplicitUserFeedback = 'not_angry' | 'do_not_disturb' | 'misunderstood' | 'stop_talking'

/** 确定性行为优先级(数值越小优先级越高) */
export const BEHAVIOR_PRIORITY = {
  USER_STOP_OR_PRIVACY_OFF: 0,
  USER_SPEAKING: 1,
  ACTIVE_DIALOGUE: 2,
  PROACTIVE_CARE: 3,
  IDLE_ACTION: 4,
} as const
