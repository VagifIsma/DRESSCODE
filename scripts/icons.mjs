import sharp from 'sharp'
import { readFileSync } from 'node:fs'
const svg = readFileSync('public/icon.svg', 'utf8')
const square = svg.replace('rx="23"', 'rx="0"')
const png = (s, n, dest) =>
  sharp(Buffer.from(s.replace('<svg ', '<svg width="' + n + '" height="' + n + '" ')))
    .png()
    .toFile(dest)
for (const size of [180, 192, 512]) await png(square, size, 'public/icon-' + size + '.png')
await png(
  square
    .replace('<path', '<g transform="translate(13 13) scale(.8)"><path')
    .replace('</svg>', '</g></svg>'),
  512,
  'public/mask-512.png',
)

import { existsSync, readdirSync } from 'node:fs'
const res = 'android/app/src/main/res/'
const assets = 'ios/App/App/Assets.xcassets/'
const foreground = svg
  .replace(/<rect.*?\/>/, '')
  .replace('<path', '<g transform="translate(15 15) scale(.76)"><path')
  .replace('</svg>', '</g></svg>')
const splash = foreground
  .replace('viewBox="0 0 128 128"', 'viewBox="0 0 512 512"')
  .replace(
    '<g ',
    '<rect width="512" height="512" fill="#F8F6F0"/><g transform="translate(192 192)"><rect width="128" height="128" rx="26" fill="#812136"/><g ',
  )
  .replace('</svg>', '</g></svg>')
if (existsSync(res)) {
  for (const [density, factor] of Object.entries({
    mdpi: 1,
    hdpi: 1.5,
    xhdpi: 2,
    xxhdpi: 3,
    xxxhdpi: 4,
  })) {
    const dir = res + 'mipmap-' + density + '/'
    await png(svg, 48 * factor, dir + 'ic_launcher.png')
    await png(svg.replace('rx="23"', 'rx="64"'), 48 * factor, dir + 'ic_launcher_round.png')
    await png(foreground, 108 * factor, dir + 'ic_launcher_foreground.png')
  }
  for (const dir of readdirSync(res)) {
    if (dir.startsWith('drawable') && existsSync(res + dir + '/splash.png'))
      await png(splash, 640, res + dir + '/splash.png')
  }
}
if (existsSync(assets)) {
  await sharp(Buffer.from(square.replace('<svg ', '<svg width="1024" height="1024" ')))
    .removeAlpha()
    .png()
    .toFile(assets + 'AppIcon.appiconset/AppIcon-512@2x.png')
  for (const file of readdirSync(assets + 'Splash.imageset/')) {
    if (file.endsWith('.png')) await png(splash, 2048, assets + 'Splash.imageset/' + file)
  }
}
