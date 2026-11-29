export class BuddyGait {
  private phaseMs = 0
  private settleMs = 0

  frame(deltaMs: number, walking: boolean) {
    const delta = Math.min(80, Math.max(0, deltaMs))
    if (walking) {
      this.phaseMs += delta
      this.settleMs = 350
    }
    else {
      this.settleMs = Math.max(0, this.settleMs - delta)
    }
    if (!this.settleMs) {
      this.phaseMs = 0
      return { standing: false, left: 0, right: 0, bob: 0 }
    }
    const stride = Math.sin(this.phaseMs / 650 * Math.PI * 2) * this.settleMs / 350
    return { standing: true, left: stride, right: -stride, bob: Math.abs(stride) * 6 }
  }
}
