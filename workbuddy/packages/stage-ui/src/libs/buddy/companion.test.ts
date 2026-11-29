import { describe, expect, it } from 'vitest'

import { Companion } from './companion'

function smiling(atMs: number) {
  return { atMs, faces: 1, smile: 0.85, eyesClosed: 0.05 }
}

describe('buddy real observation behavior contract', () => {
  it('reacts to an explicit voice cue without treating unknown audio as an emotion', () => {
    const pet = new Companion()
    expect(pet.observeVoice('EMO_UNKNOWN', 0)).toBeUndefined()
    expect(pet.observeVoice('HAPPY', 1000)?.expression).toBe('happy')
    pet.setMode('focus')
    expect(pet.observeVoice('SAD', 100000)).toBeUndefined()
  })
  it('reacts to a sustained smile, not one isolated frame', () => {
    const pet = new Companion()
    pet.setPerception(true)
    expect(pet.observe(smiling(0))).toBeUndefined()
    expect(pet.observe(smiling(500))).toBeUndefined()
    const reaction = pet.observe(smiling(1500))
    expect(pet.state).toBe('smiling')
    expect(reaction?.expression).toBe('happy')
    expect(reaction?.action).toBe('bounce')
  })

  it('does not personalize multiple faces and clears stale state when capture stops', () => {
    const pet = new Companion()
    pet.setPerception(true)
    pet.observe(smiling(0))
    pet.observe(smiling(1500))
    expect(pet.observe({ ...smiling(1800), faces: 2 })).toBeUndefined()
    expect(pet.state).toBe('unknown')
    pet.observe(smiling(2000))
    pet.observe(smiling(3500))
    pet.setPerception(false)
    expect(pet.state).toBe('unknown')
    expect(pet.observe(smiling(6000))).toBeUndefined()
  })

  it('keeps focus quiet while acknowledging a touch without proactive speech', () => {
    const pet = new Companion()
    pet.setPerception(true)
    pet.setMode('focus')
    pet.observe(smiling(0))
    expect(pet.observe(smiling(2000))).toBeUndefined()
    expect(pet.touch().message).toBe('')
    expect(pet.touch().expression).toBe('happy')
  })

  it('honors a correction and avoids repeating a care intervention', () => {
    const pet = new Companion()
    pet.setPerception(true)
    const closed = { atMs: 0, faces: 1, smile: 0, eyesClosed: 0.9 }
    pet.observe(closed)
    const care = pet.observe({ ...closed, atMs: 4000 })
    expect(care?.expression).toBe('caring')
    pet.correct(4100)
    expect(pet.state).toBe('unknown')
    expect(pet.observe({ ...closed, atMs: 8000 })).toBeUndefined()
  })

  it('changes both behavior and language when personality changes', () => {
    const pet = new Companion()
    const lively = pet.touch()
    pet.persona = 'quiet'
    const quiet = pet.touch()
    expect(lively.action).toBe('bounce')
    expect(quiet.action).toBe('lean')
    expect(lively.message).not.toBe(quiet.message)
    pet.setMode('sleep')
    expect(pet.expression).toBe('sleepy')
  })
})
