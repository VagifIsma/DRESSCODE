import { useId } from 'react'
import { colors, type Color } from '../domain/model'

// Luminance percentiles on the bundled, opaque textile pixels. Recolouring
// happens only on sample templates and leaves the user's own photos untouched.
const tones: Record<string, [number, number, number]> = {
  bag: [16, 41, 106],
  blazer: [59, 130, 167],
  bomber: [8, 25, 57],
  boots: [8, 33, 143],
  cap: [34, 64, 96],
  cardigan: [95, 147, 186],
  chinos: [103, 146, 171],
  coat: [30, 64, 101],
  cream: [169, 204, 222],
  denim: [22, 82, 149],
  flats: [13, 75, 176],
  hoodie: [31, 59, 86],
  jeans: [81, 145, 188],
  loafers: [8, 41, 139],
  navy: [12, 28, 45],
  oxford: [103, 162, 215],
  puffer: [10, 36, 73],
  raincoat: [17, 72, 106],
  ruby: [15, 30, 47],
  sandals: [25, 77, 137],
  scarf: [15, 34, 57],
  shorts: [25, 41, 61],
  skirt: [130, 175, 231],
  sneakers: [125, 203, 228],
  socks: [25, 87, 209],
  stripe: [21, 48, 227],
  sweats: [89, 137, 177],
  tank: [6, 15, 26],
  tee: [181, 208, 226],
  trainers: [36, 154, 227],
  trousers: [28, 51, 77],
  wrap: [2, 25, 45],
}

export function textile(asset: string, color: Color) {
  const [dark, mid, light] = tones[asset] ?? [0, 128, 255]
  const slope = (0.54 * 255) / (light - dark),
    intercept = 0.5 - (mid * slope) / 255
  const ramps = colors[color][1]
    .slice(1)
    .match(/../g)!
    .map((value) => {
      const v = parseInt(value, 16) / 255
      return [v * 0.23, v * 0.75, v * 0.96, v * 0.88 + 0.12, v * 0.56 + 0.44]
    })
  return { slope, intercept, ramps }
}

export function TintedItem({
  asset,
  color,
  priority,
  onError,
}: {
  asset: string
  color: Color
  priority: boolean
  onError: () => void
}) {
  const id = useId()
  const { slope, intercept, ramps } = textile(asset, color)
  const row = [0.2126 * slope, 0.7152 * slope, 0.0722 * slope, 0, intercept].join(' ')
  const [r, g, b] = ramps.map((ramp) => ramp.join(' '))
  return (
    <>
      <svg
        aria-hidden="true"
        focusable="false"
        width="0"
        height="0"
        style={{ position: 'absolute', width: 0, height: 0 }}
      >
        <defs>
          <filter id={id} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={[row, row, row, '0 0 0 1 0'].join(' ')} />
            <feComponentTransfer>
              <feFuncR type="table" tableValues={r} />
              <feFuncG type="table" tableValues={g} />
              <feFuncB type="table" tableValues={b} />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>
      <img
        src={'/wardrobe/' + asset + '.webp'}
        style={{ filter: 'url(#' + id + ')' }}
        draggable="false"
        loading={priority ? 'eager' : 'lazy'}
        onError={onError}
        alt=""
      />
    </>
  )
}
