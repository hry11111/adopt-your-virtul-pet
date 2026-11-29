export interface BuddyMicrophone {
  listening: boolean
  enabled: boolean
  off: boolean
  askPermission: () => Promise<boolean>
}
export interface BuddyVoice {
  startCall: () => void
  endCall: () => void
  stopListening: () => Promise<void>
}
export async function toggleBuddyMicrophone(devices: BuddyMicrophone, hearing: { enabled: boolean, inputMode: string }, voice: BuddyVoice) {
  if (devices.listening) {
    devices.enabled = false
    devices.off = true
    voice.endCall()
    await voice.stopListening()
    return
  }
  devices.off = false
  if (!await devices.askPermission()) {
    devices.off = true
    return
  }
  hearing.enabled = true
  hearing.inputMode = 'always-on'
  devices.enabled = true
  voice.startCall()
}
