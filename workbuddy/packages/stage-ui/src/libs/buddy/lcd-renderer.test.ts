import { expect, it, vi } from 'vitest'

import { LcdRenderer } from './lcd-renderer'

it('presents a complete pet frame at the current display size without clearing unchanged frames on resize notifications', () => {
  let width = 300
  let height = 150
  let painted = false
  let resets = 0
  const context = new Proxy({}, {
    get: (_, key) => key === 'drawImage' ? () => { painted = true } : () => {},
    set: () => true,
  })
  const canvas = {
    clientWidth: 215,
    clientHeight: 286,
    get width() { return width },
    set width(value) {
      width = value
      painted = false
      resets++
    },
    get height() { return height },
    set height(value) {
      height = value
      painted = false
      resets++
    },
    getContext: () => context,
  } as unknown as HTMLCanvasElement
  vi.stubGlobal('devicePixelRatio', 1.5)
  try {
    const renderer = new LcdRenderer({} as HTMLImageElement)
    renderer.draw(canvas, 16, 'neutral', 0, 0.7)
    expect([canvas.width, canvas.height, painted]).toEqual([323, 429, true])
    const afterResize = resets
    renderer.draw(canvas, 16, 'neutral', 0, 0.7)
    expect(painted).toBe(true)
    expect(resets).toBe(afterResize)
  }
  finally {
    vi.unstubAllGlobals()
  }
})
