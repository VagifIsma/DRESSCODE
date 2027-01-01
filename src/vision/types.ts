export type Prediction = { key: string; score: number }
export type VisionRequest = {
  id: number
  op: 'mask' | 'classify' | 'embed' | 'outfit'
  data: Uint8ClampedArray
}
export type Crop = { x: number; y: number; width: number; height: number }
export const initial: Crop = { x: 0, y: 0, width: 100, height: 100 }
