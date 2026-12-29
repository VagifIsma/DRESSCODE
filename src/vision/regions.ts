import type { Crop } from './types'

type Rectangle = { minX: number; minY: number; maxX: number; maxY: number; area: number }
function overlaps(a: Rectangle, b: Rectangle) {
  const width = Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) + 1)
  const height = Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + 1)
  return width * height > 0.2 * Math.min(a.area, b.area)
}

/**
 * Find separated islands on the foreground matte. This can include e.g.
 * two individual shoes, so the user decides whether a split makes sense.
 */
export function separate(alpha: Uint8ClampedArray, source: Crop, n = 320): Crop[] {
  if (alpha.length !== n * n) return []
  const seen = new Uint8Array(n * n)
  const pending = new Uint32Array(n * n)
  const candidates: Rectangle[] = []
  for (let at = 0; at < alpha.length; at++) {
    if (seen[at] || alpha[at] < 130) continue
    const box = { minX: n, minY: n, maxX: 0, maxY: 0, area: 0 }
    let cursor = 0,
      last = 0
    const add = (i: number) => {
      if (!seen[i] && alpha[i] >= 130) {
        seen[i] = 1
        pending[last++] = i
      }
    }
    add(at)
    while (cursor < last) {
      const i = pending[cursor++],
        x = i % n,
        y = Math.floor(i / n)
      box.area++
      box.minX = Math.min(box.minX, x)
      box.maxX = Math.max(box.maxX, x)
      box.minY = Math.min(box.minY, y)
      box.maxY = Math.max(box.maxY, y)
      if (x > 0) add(i - 1)
      if (y > 0) add(i - n)
      if (x < n - 1) add(i + 1)
      if (y < n - 1) add(i + n)
    }
    if (box.area < n * n * 0.025 || box.maxX - box.minX < n * 0.09 || box.maxY - box.minY < n * 0.09)
      continue
    candidates.push(box)
  }
  if (candidates.length < 2 || candidates.length > 6) return []
  if (candidates.some((r, i) => candidates.slice(i + 1).some((next) => overlaps(r, next)))) return []
  const margin = Math.ceil(n * 0.025)
  return candidates
    .map((b) => {
      const x = Math.max(0, b.minX - margin),
        y = Math.max(0, b.minY - margin)
      const endX = Math.min(n, b.maxX + margin + 1),
        endY = Math.min(n, b.maxY + margin + 1)
      const project = (pos: number, range: number, offset: number) =>
        Math.round((pos / n) * range + offset)
      const left = project(x, source.width, source.x),
        top = project(y, source.height, source.y)
      return {
        x: left,
        y: top,
        width: project(endX, source.width, source.x) - left,
        height: project(endY, source.height, source.y) - top,
      }
    })
    .filter((r) => r.width >= 10 && r.height >= 10)
}

// Supplement saliency when the model gives priority to just one item on
// an otherwise plain background. Avoid proposing regions on a busy scene.
export function plainBackdrop(rgba: Uint8ClampedArray, n = 320) {
  if (rgba.length !== n * n * 4) return
  const corners = [0, n - 1, n * (n - 1), n * n - 1].map((i) => rgba.slice(i * 4, i * 4 + 3))
  const rgb = [0, 1, 2].map((k) => corners.reduce((sum, c) => sum + c[k], 0) / 4)
  if (corners.some((c) => rgb.some((v, k) => Math.abs(v - c[k]) > 18))) return
  const map = new Uint8ClampedArray(n * n)
  let foreground = 0
  for (let i = 0; i < n * n; i++) {
    const delta =
      (rgba[i * 4] - rgb[0]) ** 2 + (rgba[i * 4 + 1] - rgb[1]) ** 2 + (rgba[i * 4 + 2] - rgb[2]) ** 2
    if (delta > 2500) {
      map[i] = 255
      foreground++
    }
  }
  if (foreground > n * n * 0.79 || foreground < n * n * 0.06) return
  return map
}
export function checkContrast(rgba: Uint8ClampedArray) {
  let min = 255,
    max = 0
  for (let i = 0; i < rgba.length; i += 16) {
    const l = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]
    min = Math.min(min, l)
    max = Math.max(max, l)
  }
  return max - min < 22
    ? 'This photo is almost a single color. Check the lighting and the outline of the item.'
    : ''
}
