import { Capacitor, registerPlugin } from '@capacitor/core'
import { rank } from './rank'
import type { VisionRequest } from './types'

interface Runtime {
  process(args: {
    op: VisionRequest['op']
    pixels: string
  }): Promise<{ alpha?: string; vector?: number[] }>
  release(): Promise<void>
}
const LocalVision = registerPlugin<Runtime>('LocalVision')
export const hasNativeVision = () =>
  Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('LocalVision')
export const releaseModels = () => LocalVision.release().catch(() => {})
export async function androidTask(op: VisionRequest['op'], data: Uint8ClampedArray) {
  let binary = ''
  for (let i = 0; i < data.length; i += 8192)
    binary += String.fromCharCode(...data.subarray(i, i + 8192))
  const result = await LocalVision.process({ op, pixels: btoa(binary) })
  if (op === 'mask')
    return result.alpha ? Uint8ClampedArray.from(atob(result.alpha), (c) => c.charCodeAt(0)) : null
  if (!result.vector) throw Error('Couldn’t identify the item')
  return rank(new Float32Array(result.vector))
}
