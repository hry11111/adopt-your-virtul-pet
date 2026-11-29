import type { Expression, Reaction } from './companion'

import { BuddyGait } from './gait'

/** Draws the original body with a separate animated LCD surface. */
export class LcdRenderer {
  private elapsedMs = 0
  private reactionAtMs = -10_000
  private action: Reaction['action'] = 'idle'
  private gait = new BuddyGait()

  constructor(private readonly image: HTMLImageElement, private readonly standingImage?: HTMLImageElement) {}

  react(action: Reaction['action']) {
    this.action = action
    this.reactionAtMs = this.elapsedMs
  }

  draw(canvas: HTMLCanvasElement, deltaMs: number, expression: Expression, mouth: number, activity: number, walking = false) {
    // Resizing clears the bitmap: resize and paint together before presenting.
    const width = Math.round(canvas.clientWidth * devicePixelRatio)
    const height = Math.round(canvas.clientHeight * devicePixelRatio)
    if (width <= 0 || height <= 0)
      return
    if (canvas.width !== width)
      canvas.width = width
    if (canvas.height !== height)
      canvas.height = height
    this.elapsedMs += Math.min(Math.max(deltaMs, 0), 80)
    const ctx = canvas.getContext('2d')
    if (!ctx)
      return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const scale = Math.min(canvas.width / 900, canvas.height / 1100)
    const ageMs = this.elapsedMs - this.reactionAtMs
    const bounce = this.action === 'bounce' && ageMs < 1500 ? Math.abs(Math.sin(ageMs / 130)) * 32 * (1 - ageMs / 1500) : 0
    const sway = Math.sin(this.elapsedMs / 1800) * 0.012 * activity
    const gait = this.gait.frame(deltaMs, walking)
    const standing = gait.standing && this.standingImage
    ctx.save()
    ctx.translate(canvas.width / 2, canvas.height / 2 + 15 * scale)
    ctx.scale(scale, scale)
    ctx.rotate(sway)
    ctx.translate(-680, -700 - bounce - (standing ? 60 + gait.bob : 0))
    if (standing) {
      // Draw the two leg regions behind the torso so the hip joints stay covered.
      const source = this.standingImage!
      const ratio = 1400 / source.naturalWidth
      const hip = source.naturalHeight * 0.742
      const half = source.naturalWidth / 2
      for (const [index, stride] of [gait.left, gait.right].entries()) {
        const pivotX = index === 0 ? 550 : 775
        ctx.save()
        ctx.translate(pivotX, hip * ratio)
        ctx.rotate(stride * 0.12)
        ctx.translate(-pivotX, -hip * ratio - Math.max(0, stride) * 12)
        ctx.drawImage(source, index * half, hip, half, source.naturalHeight - hip, index * 700, hip * ratio, 700, (source.naturalHeight - hip) * ratio)
        ctx.restore()
      }
      ctx.drawImage(source, 0, 0, source.naturalWidth, hip + 12, 0, 0, 1400, (hip + 12) * ratio)
      // The standing sprite's screen is slightly higher than the seated reference.
      ctx.translate(0, -65)
    }
    else {
      ctx.drawImage(this.image, 0, 0, 1400, 1400)
    }
    // Cover the two static eyes inside the existing black screen.
    ctx.fillStyle = '#151515'
    ctx.fillRect(438, 505, 325, 210)
    ctx.strokeStyle = '#27dfb8'
    ctx.fillStyle = '#27dfb8'
    ctx.shadowColor = '#27dfb8'
    ctx.shadowBlur = 13
    ctx.lineWidth = 31
    ctx.lineCap = 'round'
    const blink = this.elapsedMs % 5400 > 5220
    for (const x of [495, 709]) {
      ctx.beginPath()
      if (expression === 'sleepy' || blink) {
        ctx.moveTo(x - 24, 626)
        ctx.lineTo(x + 24, 626)
      }
      else if (expression === 'happy') {
        ctx.moveTo(x - 35, 618)
        ctx.quadraticCurveTo(x, 555, x + 35, 618)
      }
      else if (expression === 'caring') {
        ctx.moveTo(x - 25, 585)
        ctx.lineTo(x + 15, 610)
      }
      else if (expression === 'thinking') {
        const lift = Math.sin(this.elapsedMs / 250 + x) * 12
        ctx.moveTo(x, 592 + lift)
        ctx.lineTo(x, 635 + lift)
      }
      else {
        ctx.moveTo(x, expression === 'curious' ? 545 : 557)
        ctx.lineTo(x, expression === 'listening' ? 650 : 676)
      }
      ctx.stroke()
    }
    ctx.lineWidth = 10
    ctx.beginPath()
    if (expression === 'talking') {
      ctx.ellipse(600, 724, 25, 8 + Math.min(1, mouth) * 23, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    else if (expression === 'happy') {
      ctx.moveTo(577, 715)
      ctx.quadraticCurveTo(600, 741, 623, 715)
      ctx.stroke()
    }
    ctx.shadowBlur = 0
    // Low contrast scan lines stay inside the screen.
    ctx.fillStyle = '#27dfb807'
    for (let y = 510; y < 750; y += 7)
      ctx.fillRect(420, y, 360, 2)
    ctx.restore()
  }
}
