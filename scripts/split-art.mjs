// Package the transparent product sheets into independent, tappable assets.
import sharp from 'sharp'
import { existsSync } from 'node:fs'
const sheets = [
  ['bomber', 'cream', 'loafers', 'trousers'],
  ['denim', 'oxford', 'sneakers', 'jeans'],
  ['blazer', 'tank', 'boots', 'skirt'],
  ['wrap', 'ruby', 'flats', 'bag'],
  ['coat', 'hoodie', 'trainers', 'sweats'],
  ['raincoat', 'tee', 'sandals', 'shorts'],
  ['puffer', 'navy', 'scarf', 'socks'],
  ['stripe', 'cardigan', 'cap', 'chinos'],
]
sheets.splice(4, 4, sheets.slice(4).flat())
for (const [idx, group] of sheets.entries()) {
  const file = '.local/art/' + (idx + 1) + '.png'
  if (!existsSync(file)) continue
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  // Locate the nearest gutter independently for each row.
  function gutter(n, range, vertical = false) {
    let best = n / 2,
      min = Infinity
    for (let k = Math.round(0.41 * n); k < 0.59 * n; k++) {
      let v = Math.abs(k - n / 2) * 1.5
      for (let j = range[0]; j < range[1]; j++) v += data[4 * (vertical ? j * w + k : k * w + j) + 3]
      if (v < min) {
        min = v
        best = k
      }
    }
    return best
  }
  if (group.length === 16) {
    for (let i = 0; i < 16; i++) {
      const width = Math.floor(w / 4),
        height = Math.floor(h / 4)
      const crop = await sharp(file)
        .extract({ left: width * (i % 4), top: height * Math.floor(i / 4), width, height })
        .png()
        .toBuffer()
      await sharp(crop)
        .trim({ threshold: 35 })
        .webp({ quality: 92 })
        .toFile('public/wardrobe/' + group[i] + '.webp')
    }
    continue
  }
  const y = gutter(h, [0, w])
  for (let i = 0; i < 4; i++) {
    const top = i > 1 ? y : 0,
      bottom = i > 1 ? h : y,
      x = gutter(w, [top, bottom], true)
    const left = i % 2 ? x : 0,
      right = i % 2 ? w : x
    const out = await sharp(
      await sharp(file)
        .extract({ left, top, width: right - left, height: bottom - top })
        .png()
        .toBuffer(),
    )
      .trim({ threshold: 40 })
      .webp({ quality: 89, alphaQuality: 93, effort: 5 })
      .toFile('public/wardrobe/' + group[i] + '.webp')
    console.log(group[i], out.width, out.height, Math.round(out.size / 1024) + ' KiB')
  }
}
