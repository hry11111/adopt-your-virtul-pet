export interface CaptureStream {
  getTracks: () => Array<{ stop: () => void }>
}

export interface CaptureConsumer {
  start: (stream: CaptureStream) => Promise<void>
  stop: () => void
}

/** Serializes permission, initialization and release for one camera owner. */
export class CameraCapture {
  private generation = 0
  private stream?: CaptureStream
  private opening?: Promise<void>
  private consuming = false
  constructor(
    private readonly acquire: () => Promise<CaptureStream>,
    private readonly consumer: CaptureConsumer,
  ) {}

  start(): Promise<void> {
    if (this.opening)
      return this.opening
    if (this.stream)
      return Promise.resolve()
    const generation = ++this.generation
    const opening = this.open(generation).finally(() => {
      if (this.opening === opening)
        this.opening = undefined
    })
    this.opening = opening
    return opening
  }

  private async open(generation: number) {
    const stream = await this.acquire()
    if (generation !== this.generation) {
      stream.getTracks().forEach(track => track.stop())
      return
    }
    this.stream = stream
    this.consuming = true
    try {
      await this.consumer.start(stream)
      // A model may finish initialization after the user closed the camera.
      if (generation !== this.generation)
        this.consumer.stop()
    }
    catch (error) {
      this.stop()
      throw error
    }
  }

  stop() {
    this.generation++
    this.stream?.getTracks().forEach(track => track.stop())
    this.stream = undefined
    if (this.consuming)
      this.consumer.stop()
    this.consuming = false
  }
}
