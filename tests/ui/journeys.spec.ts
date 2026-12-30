import { sampleStock } from '../../src/domain/market'
import test, { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click()
const photos = (p: Page) => p.getByLabel('Item photos', { exact: true })
const toggle = (p: Page, name: RegExp) => p.getByRole('switch', { name }).click()
const start = async (p: Page) => {
  await p.goto('/')
  await click(p, 'Choose my items')
  for (const i of ['Ribbed sweater', 'Pleated trousers', 'White sneakers', 'Chelsea boots'])
    await click(p, i)
  await click(p, 'Build an outfit')
  await expect(button(p, "I'll wear this")).toBeVisible()
}

test('T08 eight photos and two broken files, partial confirmation and late cancellation', async ({
  page: p,
}) => {
  test.setTimeout(280000)
  const good = ['cream', 'trousers', 'loafers', 'bomber', 'oxford', 'jeans', 'sneakers', 'wrap']
  await p.goto('/')
  await click(p, 'Add from photo')
  const files = await Promise.all(
    good.map(async (key) => ({
      name: key + '.webp',
      mimeType: 'image/webp',
      buffer: await readFile('public/wardrobe/' + key + '.webp'),
    })),
  )
  const broken = { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not image data') }
  await photos(p).setInputFiles([broken, ...files, broken])
  await expect(p.locator('.draft-link')).toHaveCount(8, { timeout: 210000 })
  await expect(button(p, 'Retry')).toHaveCount(2)
  for (let index = 0; index < 8; index++) {
    await p.locator('.draft-link').nth(index).click()
    await p.getByLabel('Name', { exact: true }).fill('Item ' + (index + 1))
    await click(p, 'Confirm item')
  }
  await click(p, 'Add to wardrobe · 8 items')
  await expect(button(p, 'Retry')).toHaveCount(2)
  await button(p, 'Retry').first().click()
  await expect(button(p, 'Retry')).toHaveCount(2)
  await click(p, 'Delete photo 1')
  await click(p, 'Delete photo 1')
  await photos(p).setInputFiles('public/wardrobe/hoodie.webp')
  await click(p, 'Delete photo 1')
  await click(p, 'Close')
  await click(p, 'Wardrobe')
  await p.reload()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(8)
})

test('a draft can be resumed after navigating away, then deleted by confirming it', async ({
  page: p,
}) => {
  await p.goto('/')
  await click(p, 'Add from photo')
  await toggle(p, /Save drafts/)
  await toggle(p, /Remove background/)
  await photos(p).setInputFiles('public/wardrobe/ruby.webp')
  await p.locator('.draft-link').click()
  await p.getByLabel('Name', { exact: true }).fill('Summer dress')
  await click(p, 'Dresses')
  await click(p, 'Confirm item')
  await expect(button(p, 'Add to wardrobe · 1 item')).toBeEnabled()
  await click(p, 'Close')
  await p.reload()
  await click(p, 'Add from photo')
  await expect(p.getByText(/Drafts restored/)).toBeVisible()
  await click(p, 'Add to wardrobe · 1 item')
  await expect(button(p, 'Summer dress')).toBeVisible()
  await p.reload()
  await click(p, 'From photo')
  await expect(button(p, 'Choose photos JPEG, PNG, WebP · up to 18 MB')).toBeVisible()
  await expect(p.locator('.draft-link')).toHaveCount(0)
})

test('shop compares a photo without saving it and labels partner offers', async ({ page: p }) => {
  await start(p)
  await click(p, 'Wardrobe')
  await click(p, /Check a purchase/)
  await click(p, 'Check from photo')
  await toggle(p, /Remove background/)
  await photos(p).setInputFiles('public/wardrobe/oxford.webp')
  await p.locator('.draft-link').click()
  await p.getByLabel('Name', { exact: true }).fill('Test shirt')
  await click(p, 'Confirm item')
  await click(p, 'Compare with wardrobe')
  await expect(p.getByText('Test shirt', { exact: true })).toBeVisible()
  await expect(p.getByText(/Combination 1 of/)).toBeVisible()
  await p.route('**/api/stock', (route) => route.fulfill({ json: { rows: sampleStock(Date.now()) } }))
  await click(p, 'Nearby stores')
  await expect(button(p, 'Show example')).toHaveCount(0)
  await click(p, 'Find in stores')
  await expect(p.locator('.sponsor')).toContainText('Sponsored')
  await expect(button(p, /Check with store/)).toBeVisible()
  await click(p, 'Hide offer')
  await expect(p.locator('.sponsor')).toHaveCount(0)
  await click(p, 'Close')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
  await expect(button(p, 'Test shirt')).toHaveCount(0)
})

test('T16 guest backup, explicit clear and restore, an invalid backup is rejected', async ({
  page: p,
}) => {
  await start(p)
  await click(p, 'Profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(p, /Data and privacy/)
  const [download] = await Promise.all([p.waitForEvent('download'), click(p, /Download backup/)])
  const original = await readFile(await download.path())
  await click(p, /Delete local data/)
  await click(p, 'Delete everything')
  await expect(button(p, 'Choose my items')).toBeVisible()
  await click(p, 'Profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(p, /Data and privacy/)
  const input = p.getByLabel('Wardrobe backup')
  await input.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(p.getByRole('alert')).toContainText('Couldn’t read')
  await input.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: original })
  await click(p, 'Replace')
  await click(p, 'Restore')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
  await p.reload()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
})
