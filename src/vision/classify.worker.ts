import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { rank } from './rank'
import type { VisionRequest } from './types'

env.wasm.wasmPaths = { wasm: new URL(wasm, self.location.href).href }
env.wasm.numThreads = 1
env.logLevel = 'error'
const sessions = new Map<string, Promise<InferenceSession>>()

function session(name: string) {
  if (!sessions.has(name)) {
    const task = InferenceSession.create('/models/' + name + '.onnx', {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
    }).catch((e) => {
      sessions.delete(name)
      throw e
    })
    sessions.set(name, task)
  }
  return sessions.get(name)!
}
function tensor(data: Uint8ClampedArray, size: number, mean: number[], std: number[]) {
  const plane = size * size,
    values = new Float32Array(plane * 3)
  for (let i = 0; i < plane; i++)
    for (let c = 0; c < 3; c++) values[i + c * plane] = (data[4 * i + c] / 255 - mean[c]) / std[c]
  return new Tensor('float32', values, [1, 3, size, size])
}
async function mask(data: Uint8ClampedArray) {
  const net = await session('u2netp')
  const input = tensor(data, 320, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
  const out = await net.run({ [net.inputNames[0]]: input }, [net.outputNames[0]])
  const pixels = out[net.outputNames[0]].data as Float32Array
  let low = 1,
    high = 0
  for (const n of pixels) {
    if (n > high) high = n
    if (n < low) low = n
  }
  if (high - low < 0.2) return null
  const alpha = new Uint8ClampedArray(320 ** 2)
  for (let n = 0; n < pixels.length; n++)
    alpha[n] = Math.max(0, Math.min(255, ((pixels[n] - low) / (high - low) - 0.18) * 398))
  return alpha
}
async function classify(data: Uint8ClampedArray, embed: boolean) {
  const net = await session('clip-vision')
  const input = tensor(
    data,
    224,
    [0.48145466, 0.4578275, 0.40821073],
    [0.26862954, 0.26130258, 0.27577711],
  )
  const out = await net.run({ pixel_values: input })
  const vector = out.image_embeds.data as Float32Array
  return embed ? vector : rank(vector)
}
async function parseOutfit(data: Uint8ClampedArray) {
  const net = await session('schp-atr')
  const input = tensor(data, 512, [0.406, 0.456, 0.485], [0.225, 0.224, 0.229])
  const output = await net.run({ pixel_values: input }, ['logits'])
  const logits = output.logits
  const values = logits.data as Float32Array
  const size = 512 * 512
  if (values.length !== 18 * size) throw Error('Invalid label dimensions')
  const labels = new Uint8ClampedArray(size)
  for (let c = 1; c < 18; c++)
    for (let i = 0; i < size; i++) {
      if (values[c * size + i] > values[labels[i] * size + i]) labels[i] = c
    }
  logits.dispose()
  input.dispose()
  return labels
}
self.onmessage = async (e: MessageEvent<VisionRequest>) => {
  const { id, op, data } = e.data
  try {
    const result =
      op === 'outfit'
        ? await parseOutfit(data)
        : op === 'mask'
          ? await mask(data)
          : await classify(data, op === 'embed')
    self.postMessage({ id, result })
  } catch {
    self.postMessage({ id, failed: true })
  }
}
