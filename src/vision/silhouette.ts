import type { Measure } from '../domain/sizing'

export type View = 'front' | 'side'
export const defaultLevels: Record<Measure, number> = { chest: 28, waist: 39, hips: 50 }
export const bounds: Record<Measure, [number, number]> = {
  chest: [20, 33],
  waist: [34, 45],
  hips: [46, 57],
}
export type Line = [number, number]
export type Shape = {
  aspect: number
  top: number
  bottom: number
  center: number
  segments: Line[][]
  path: string
  width: number
  height: number
}
function median(xs: number[]) {
  const ordered = xs.slice().sort((a, b) => a - b)
  return ordered[Math.floor(ordered.length / 2)]
}
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))

// Segments are horizontal, measured in the square mask's coordinates. Restore
// the original aspect when projecting onto a height calibrated in centimetres.
export function section(shape: Shape, percent: number) {
  const y = Math.round(shape.top + ((shape.bottom - shape.top) * percent) / 100)
  const lines: Line[] = []
  for (let index = y - 2; index <= y + 2; index++) {
    const row = shape.segments[index] ?? []
    const line = row.find(([l, r]) => l <= shape.center && shape.center <= r)
    if (line) lines.push(line)
  }
  if (lines.length < 3)
    throw Error(
      'No outline detected at the measurement line. Move the line up or down or retake the photo.',
    )
  const left = median(lines.map((l) => l[0])),
    right = median(lines.map((l) => l[1]))
  return { left, right, y, ratio: ((right - left + 1) * shape.aspect) / (shape.bottom - shape.top + 1) }
}

export function extractShape(alpha: Uint8ClampedArray, aspect: number, n = 320): Shape {
  if (!Number.isFinite(aspect) || aspect <= 0 || alpha.length !== n * n)
    throw Error('Couldn’t read the silhouette.')
  const segments: Line[][] = []
  let top = n,
    bottom = 0,
    count = 0
  const path: string[] = []
  for (let y = 0; y < n; y++) {
    const row: Line[] = []
    for (let x = 0; x < n; x++) {
      if (alpha[y * n + x] < 140) continue
      const first = x
      while (x < n - 1 && alpha[y * n + x + 1] >= 140) x++
      if (x - first < 2) continue
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      count += x - first + 1
      row.push([first, x])
      path.push('M' + first + ' ' + y + 'h' + (x - first + 1) + 'v1.2H' + first + 'Z')
    }
    segments.push(row)
  }
  if (top < 3 || bottom >= n - 3)
    throw Error(
      'The outline touches the top or bottom edge. Leave some space above your head and below your feet.',
    )
  if (bottom - top < n * 0.53 || count < n * n * 0.026 || count > n * n * 0.75)
    throw Error(
      'Couldn’t detect a single full-body silhouette. Move closer to the camera and use a contrasting background.',
    )
  const central = (level: number) => {
    const row = segments[Math.round(top + (bottom - top) * level)]
    const line = row.slice().sort(([a, b], [c, d]) => d - c - (b - a))[0]
    if (!line) throw Error('The silhouette has gaps. Make sure your whole body is visible.')
    return (line[0] + line[1]) / 2
  }
  const head = central(0.06),
    hip = central(0.5),
    chest = central(0.28),
    waist = central(0.39)
  const center = median([hip, chest, waist])
  if (
    Math.max(Math.abs(head - hip) * 0.7, Math.abs(chest - hip), Math.abs(waist - hip)) * aspect >
    (bottom - top) * 0.072
  )
    throw Error('The silhouette is tilted. Stand up straight and hold the camera level.')
  const shape = { aspect, top, bottom, center, segments, path: path.join(''), width: n, height: n }
  for (const at of [28, 39, 50]) {
    const cut = section(shape, at)
    if (cut.left < 2 || cut.right > n - 3 || cut.ratio < 0.051 || cut.ratio > 0.42)
      throw Error(
        'Couldn’t distinguish your torso from your arms or the background. Try retaking the photo.',
      )
  }
  return shape
}

export function ellipsePerimeter(width: number, depth: number) {
  const a = width / 2,
    b = depth / 2
  if (!(a > 0 && b > 0)) throw Error('Invalid silhouette boundaries.')
  const h = ((a - b) / (a + b)) ** 2
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)))
}

export function estimate(front: Shape, side: Shape, height: number, levels: Record<Measure, number>) {
  if (!Number.isFinite(height) || height < 80 || height > 255)
    throw Error('Enter your measured height in centimeters.')
  const output = { chest: 0, waist: 0, hips: 0 }
  for (const key of Object.keys(levels) as Measure[]) {
    const at = clamp(levels[key], ...bounds[key])
    const w = section(front, at).ratio,
      d = section(side, at).ratio
    if (d / w < 0.31 || d / w > 1.35 || w < 0.095 || w > 0.39 || d < 0.066 || d > 0.36)
      throw Error(
        'Couldn’t match the two views. Make sure your arms don’t cover your torso or use a measuring tape.',
      )
    const result = ellipsePerimeter(w * height, d * height)
    if (result < 30 || result > 250)
      throw Error('Couldn’t verify the scale. Enter your measurements manually.')
    output[key] = Math.round(result)
  }
  return output
}
