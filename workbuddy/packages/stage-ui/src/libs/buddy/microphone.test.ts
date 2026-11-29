import { expect, it, vi } from 'vitest'
import { toggleBuddyMicrophone } from './microphone'

it('starts conversational voice submission only after microphone permission', async () => {
  const devices = { listening: false, enabled: false, off: true, askPermission: vi.fn(async () => true) }
  const hearing = { enabled: false, inputMode: 'push-to-talk' }
  const voice = { startCall: vi.fn(), endCall: vi.fn(), stopListening: vi.fn(async () => {}) }
  await toggleBuddyMicrophone(devices, hearing, voice)
  expect(voice.startCall).toHaveBeenCalledOnce()
  expect(devices).toMatchObject({ enabled: true, off: false })
  expect(hearing).toEqual({ enabled: true, inputMode: 'always-on' })
  devices.listening = true
  await toggleBuddyMicrophone(devices, hearing, voice)
  expect(voice.endCall).toHaveBeenCalledOnce()
  expect(voice.stopListening).toHaveBeenCalledOnce()
  expect(devices).toMatchObject({ enabled: false, off: true })
})

it('keeps capture disabled when permission is declined', async () => {
  const devices = { listening: false, enabled: false, off: false, askPermission: vi.fn(async () => false) }
  const voice = { startCall: vi.fn(), endCall: vi.fn(), stopListening: vi.fn(async () => {}) }
  await toggleBuddyMicrophone(devices, { enabled: false, inputMode: 'always-on' }, voice)
  expect(devices.off).toBe(true)
  expect(voice.startCall).not.toHaveBeenCalled()
})
