export const BUDDY_CAPTION_HEIGHT = 112

export class BuddyMovement {
  private previous = 0

  step(elapsed: number, enabled: boolean, busy: boolean, activity: number) {
    const dt = Math.max(0, Math.min(100, elapsed - this.previous)) / 1000
    this.previous = elapsed
    if (!enabled || busy || activity <= 0 || elapsed % 18_000 < 10_000)
      return { x: 0, y: 0 }
    const heading = Math.floor(elapsed / 18_000) * 2.4 + 0.5
    const speed = 18 + Math.min(1, activity) * 46
    return { x: Math.cos(heading) * speed * dt, y: Math.sin(heading) * speed * dt * 0.45 }
  }
}

export function fitBuddyBounds(current: { x: number, y: number, width: number, height: number }, area: typeof current, change: { dx?: number, dy?: number, scale?: number }) {
  if (Object.values(change).some(value => !Number.isFinite(value)))
    throw new Error('Buddy bounds must be finite')
  const scale = change.scale === undefined ? undefined : Math.max(0.65, Math.min(1.6, change.scale))
  const width = Math.min(area.width, scale === undefined ? current.width : Math.round(330 * scale))
  const height = Math.min(area.height, scale === undefined ? current.height : Math.round(440 * scale) + BUDDY_CAPTION_HEIGHT)
  const moving = change.dx !== undefined || change.dy !== undefined
  const x = current.x + (change.dx ?? 0) + (moving ? 0 : (current.width - width) / 2)
  const y = current.y + (change.dy ?? 0) + (moving ? 0 : current.height - height)
  return {
    x: Math.round(Math.max(area.x, Math.min(area.x + area.width - width, x))),
    y: Math.round(Math.max(area.y, Math.min(area.y + area.height - height, y))),
    width,
    height,
  }
}

export class BuddyToolbar {
  private until = -1

  reveal(now: number) {
    this.until = now + 1800
  }

  visible(now: number, held: boolean) {
    return held || now < this.until
  }
}
