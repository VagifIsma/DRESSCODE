import { test, expect, type Page } from '@playwright/test'
import sharp from 'sharp'
const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).click({ timeout: 8000 })

test('empty wardrobe accepts a swipe and remembers style and measurements after reload', async ({
  page: p,
}) => {
  await p.goto('/')
  await click(p, 'Profile')
  await click(p, 'Settings')
  await p.getByRole('button', { name: /Sizes and measurements/ }).click()
  await p.getByLabel('Height', { exact: true }).fill('180')
  await click(p, 'Relaxed')
  await click(p, 'Save')
  await click(p, 'Ideas')
  const current = p.locator('.idea-pieces')
  const first = await current.innerText()
  const box = (await p.locator('.idea-art').boundingBox())!
  await p.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2)
  await p.mouse.down()
  await p.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 10 })
  await p.mouse.up()
  await expect(current).not.toHaveText(first)
  await click(p, 'Pass')
  await click(p, 'Undo rating')
  await p.reload()
  await p.getByRole('button', { name: /Liked ideas/ }).click()
  await expect(current).toHaveText(first)
  await click(p, 'Profile')
  await click(p, 'Settings')
  await p.getByRole('button', { name: /Sizes and measurements/ }).click()
  await expect(p.getByLabel('Height', { exact: true })).toHaveValue('180')
  await click(p, 'Save')
  await click(p, 'Wardrobe')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(0)
})
test('two consecutive views of a hoodie become one garment, reversible, editable after reload', async ({
  page: p,
}) => {
  test.setTimeout(130000)
  await p.goto('/')
  await click(p, 'Add from photo')
  const src = 'public/wardrobe/hoodie.webp'
  // Controlled print variation, not a photograph of the back.
  const print = Buffer.from(
    '<svg width="150" height="120" xmlns="http://www.w3.org/2000/svg"><circle cx="75" cy="60" r="55" fill="#bf3247"/><path d="M35 70 75 22 115 70 75 54Z" fill="white"/></svg>',
  )
  const alt = await sharp(src)
    .flop()
    .composite([{ input: print, gravity: 'center' }])
    .webp({ quality: 81 })
    .toBuffer()
  const front = await sharp(src).png().toBuffer()
  await p.getByLabel('Item photos', { exact: true }).setInputFiles([
    { buffer: front, name: 'front.png', mimeType: 'image/png' },
    { buffer: alt, name: 'back.webp', mimeType: 'image/webp' },
  ])
  await expect(p.getByText('View of item #1')).toBeVisible({ timeout: 45000 })
  await click(p, 'Separate item')
  await expect(p.locator('.draft-link')).toHaveCount(2)
  await click(p, 'One item · multiple views')
  await p.locator('.draft-link').click()
  await p.getByLabel('Name', { exact: true }).fill('Printed hoodie')
  await click(p, 'Confirm item')
  await click(p, 'Add to wardrobe · 1 item')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await p.reload()
  await click(p, 'Printed hoodie')
  const image = p.locator('.preview-item img')
  const cover = await image.getAttribute('src')
  await click(p, 'View 2')
  await expect(image).not.toHaveAttribute('src', cover!)
  const other = await image.getAttribute('src')
  await click(p, 'Set as cover')
  await p.locator('.angle-add input').setInputFiles(src)
  await expect(p.locator('.angle-strip button')).toHaveCount(3)
  await p.reload()
  await click(p, 'Printed hoodie')
  await expect(image).toHaveAttribute('src', other!)
  await click(p, 'View 3')
  await click(p, 'Delete view')
  await click(p, 'Delete photo')
  await expect(p.locator('.angle-strip button')).toHaveCount(2)
})
test('Baku map works without inventory and fallback never presents a fake quantity', async ({
  page: p,
}) => {
  await p.route('**/api/nearby/*', (route) => route.fulfill({ status: 503, json: { error: 'offline' } }))
  await p.goto('/#map')
  await expect(p.locator('.store-pin')).toHaveCount(5)
  await p.locator('.store-pin').filter({ hasText: '3' }).click()
  await expect(p.locator('.store-stock h2')).toHaveText('Meshque')
  await p.locator('.city-map').click({ position: { x: 70, y: 130 } })
  await expect(p.locator('.store-list')).toContainText('km')
  await expect(p.locator('.store-stock')).toContainText('Store listings unavailable')
  await expect(p.locator('.products a')).toHaveCount(0)
  await expect(p.locator('.city-map canvas')).toHaveCount(1)
  expect(await p.evaluate(() => document.body.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('can combine existing cards from a backup and reload all views', async ({ page: p }) => {
  const { fresh } = await import('../../src/domain/model')
  const { byAsset } = await import('../../src/domain/catalog')
  const { readFile } = await import('node:fs/promises')
  const file = await readFile('public/wardrobe/hoodie.webp')
  const photo = 'data:image/webp;base64,' + file.toString('base64')
  const v = fresh()
  v.items = [
    { ...byAsset.hoodie, id: 'front', name: 'Front', photo, source: 'photo' },
    { ...byAsset.hoodie, id: 'back', name: 'Back', photo, source: 'photo', views: [photo] },
  ]
  await p.goto('/#profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await p.getByRole('button', { name: /Data and privacy/ }).click()
  await p.getByLabel('Wardrobe backup').setInputFiles({
    name: 'closet.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(v)),
  })
  await click(p, 'Replace')
  await click(p, 'Restore')
  await click(p, 'Front')
  await p.getByText('Merge with another item').click()
  await p.locator('.angle-merge button').click()
  await click(p, 'Merge')
  await expect(p.locator('.angle-strip button')).toHaveCount(3)
  await p.reload()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await click(p, 'Front')
  await expect(p.locator('.angle-strip button')).toHaveCount(3)
})
