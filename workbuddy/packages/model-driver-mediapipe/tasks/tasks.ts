export interface VisionTaskAssets {
  pose: string
  hands: string
  face: string
}

export const visionTaskAssets: VisionTaskAssets = {
  pose: new URL('./assets/pose_landmarker_lite.task', import.meta.url).href,
  hands: new URL('./assets/hand_landmarker.task', import.meta.url).href,
  face: new URL('./assets/face_landmarker.task', import.meta.url).href,
}

export const visionTaskWasmRoot = new URL('./assets/wasm', import.meta.url).href

// Vite emits explicit assets; a directory URL alone is not copied into a release.
export const visionTaskWasmFiles = {
  wasmLoaderPath: new URL('./assets/wasm/vision_wasm_internal.js', import.meta.url).href,
  wasmBinaryPath: new URL('./assets/wasm/vision_wasm_internal.wasm', import.meta.url).href,
}
