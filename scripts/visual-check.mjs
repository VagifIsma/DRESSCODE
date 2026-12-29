import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { createServer } from '../server/app.ts'

const folder = '.local/visual-check'
await mkdir(folder, { recursive: true })
const output = []
const app = await createServer({
  target: ':memory:',
  noncommercial: false,
  editorialDir: folder + '/edition',
})
let browser
const pixels = (png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
async function compare(p, screen) {
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(
      [...document.images]
        .filter((i) => i.getBoundingClientRect().width && i.loading !== 'lazy')
        .map((i) => i.decode()),
    )
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  const current = await p.screenshot({
    path: folder + '/' + screen + '.png',
    scale: 'css',
    animations: 'disabled',
    caret: 'hide',
  })
  const [now, ref] = await Promise.all([
    pixels(current),
    pixels(await readFile('docs/screens/' + screen + '.png')),
  ])
  for (const dim of ['width', 'height', 'channels']) assert.equal(now.info[dim], ref.info[dim])
  const { width, height, channels } = now.info
  const diff = Buffer.alloc(now.data.length)
  let changed = 0
  for (let i = 0; i < diff.length; i += channels) {
    let delta = 0
    for (let c = 0; c < channels; c++)
      delta = Math.max(delta, Math.abs(now.data[i + c] - ref.data[i + c]))
    const mismatch = delta > 12
    if (mismatch) changed++
    for (let c = 0; c < channels; c++)
      diff[i + c] = mismatch ? (c === 0 ? 210 : 22) : Math.floor(0.22 * ref.data[i + c] + 195)
  }
  if (changed)
    await sharp(diff, { raw: { width, height, channels } })
      .png()
      .toFile(folder + '/' + screen + '-changes.png')
  output.push({
    screen,
    width,
    height,
    changed,
    total: width * height,
    percent: Number(((changed * 100) / (width * height)).toFixed(4)),
  })
}
try {
  const url = await app.listen({ host: '127.0.0.1', port: 0 })
  browser = await chromium.launch()
  for (const [screen, width, height, mobile] of [
    ['web', 1440, 900, false],
    ['mobile', 390, 844, true],
  ]) {
    const context = await browser.newContext({
      locale: 'en-US',
      timezoneId: 'Asia/Baku',
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      colorScheme: 'light',
      serviceWorkers: 'block',
    })
    const p = await context.newPage()
    p.setDefaultTimeout(8000)
    const button = (name) => p.getByRole('button', { name, exact: true })
    await p.clock.setFixedTime(new Date('2026-12-28T08:30:00+04:00'))
    await p.goto(url)
    await button('Choose my items').waitFor()
    await compare(p, screen)
    if (mobile) {
      await button('Choose my items').click()
      for (const item of [
        'Suede bomber',
        'Ribbed sweater',
        'Pleated trousers',
        'Leather loafers',
        'Striped shirt',
        'White sneakers',
        'Straight-leg jeans',
      ]) {
        await button(item).click()
      }
      await button('Build an outfit').click()
      await p.getByText('From your wardrobe', { exact: true }).waitFor()
      await button('Wardrobe').click()
      await p.locator('.closet-grid .mini').first().waitFor()
      await compare(p, 'closet')
    }
    await context.close()
  }
  console.table(output)
  await writeFile(
    folder + '/result.json',
    JSON.stringify({ browser: browser.version(), output }, null, 2) + '\n',
  )
  for (const row of output)
    assert.ok(
      row.percent <= 0.3,
      row.screen + ': compare with docs/screens. See captures and differences in ' + folder,
    )
} finally {
  await browser?.close()
  await app.close()
}
