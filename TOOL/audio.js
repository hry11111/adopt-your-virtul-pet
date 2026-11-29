;(function (root) {
  'use strict'
  class SoundEngine {
    constructor() {
      this.context = null
      this.channels = new Map()
    }

    async ready() {
      this.context ||= new AudioContext()
      if (this.context.state !== 'running') await this.context.resume()
      return this.context
    }

    async start(name, type, volume) {
      const context = await this.ready()
      this.stop(name)
      const size = context.sampleRate * 6
      const buffer = context.createBuffer(2, size, context.sampleRate)
      for (let channel = 0; channel < 2; channel++) {
        const data = buffer.getChannelData(channel)
        let brown = 0
        let b0 = 0
        let b1 = 0
        let b2 = 0
        let b3 = 0
        let b4 = 0
        let b5 = 0
        let b6 = 0
        for (let i = 0; i < size; i++) {
          const white = Math.random() * 2 - 1
          if (type === 'brown') {
            brown = (brown + 0.02 * white) / 1.02
            data[i] = brown * 3.5
          } else if (type === 'pink') {
            b0 = 0.99886 * b0 + white * 0.0555179
            b1 = 0.99332 * b1 + white * 0.0750759
            b2 = 0.969 * b2 + white * 0.153852
            b3 = 0.8665 * b3 + white * 0.3104856
            b4 = 0.55 * b4 + white * 0.5329522
            b5 = -0.7616 * b5 - white * 0.016898
            data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
            b6 = white * 0.115926
          } else if (type === 'rain') {
            const swell =
              0.4 + 0.15 * Math.sin(((i / context.sampleRate) * Math.PI) / 3)
            data[i] = white * swell
          } else data[i] = white * 0.45
        }
        // Join the loop with a short crossfade to avoid a periodic click.
        const fade = Math.floor(context.sampleRate * 0.02)
        for (let i = 0; i < fade; i++) {
          const mix = i / fade
          data[size - fade + i] =
            data[size - fade + i] * (1 - mix) + data[i] * mix
        }
      }
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.loopStart = 0.02
      const gain = context.createGain()
      gain.gain.setValueAtTime(0, context.currentTime)
      gain.gain.linearRampToValueAtTime(
        (volume / 100) * 0.65,
        context.currentTime + 0.25,
      )
      if (type === 'rain') {
        const filter = context.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 5000
        source.connect(filter).connect(gain)
        source.onended = () => filter.disconnect()
      } else source.connect(gain)
      gain.connect(context.destination)
      source.start()
      this.channels.set(name, { source, gain })
    }

    volume(name, value) {
      const channel = this.channels.get(name)
      if (channel)
        channel.gain.gain.setTargetAtTime(
          (value / 100) * 0.65,
          this.context.currentTime,
          0.1,
        )
    }

    stop(name) {
      const channel = this.channels.get(name)
      if (!channel) return
      channel.source.stop()
      channel.source.disconnect()
      channel.gain.disconnect()
      this.channels.delete(name)
    }

    async chime() {
      const context = await this.ready()
      for (const [offset, frequency] of [
        [0, 660],
        [0.2, 880],
      ]) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.value = frequency
        const start = context.currentTime + offset
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.12, start + 0.025)
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5)
        oscillator.connect(gain).connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.51)
        oscillator.onended = () => {
          oscillator.disconnect()
          gain.disconnect()
        }
      }
    }

    close() {
      for (const name of this.channels.keys()) this.stop(name)
      if (this.context) void this.context.close()
    }
  }
  root.ToolboxSound = SoundEngine
})(globalThis)
