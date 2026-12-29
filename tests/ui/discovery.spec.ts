import { test, expect, type Page } from '@playwright/test'
import sharp from 'sharp'
const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).click({ timeout: 8000 })

test('empty wardrobe accepts a swipe and remembers style and measurements after reload', async ({
  page: p,
}) => {
  await p.goto('/')
  await click(p, 'Снять мерки')
  await p.getByLabel('Рост', { exact: true }).fill('180')
  await click(p, 'Свободная')
  await click(p, 'Сохранить')
  await expect(p.locator('.idea-copy')).toContainText('рост 180')
  const current = p.locator('.idea-pieces')
  const first = await current.innerText()
  const box = (await p.locator('.idea-art').boundingBox())!
  await p.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2)
  await p.mouse.down()
  await p.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 10 })
  await p.mouse.up()
  await expect(current).not.toHaveText(first)
  await click(p, 'Не моё')
  await click(p, 'Отменить оценку')
  await p.reload()
  await p.getByRole('button', { name: /Понравившиеся идеи/ }).click()
  await expect(current).toHaveText(first)
  await expect(p.locator('.idea-copy')).toContainText('рост 180')
  await click(p, 'Гардероб')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(0)
})
test('two consecutive views of a hoodie become one garment, reversible, editable after reload', async ({
  page: p,
}) => {
  test.setTimeout(130000)
  await p.goto('/')
  await click(p, 'Снять вещи')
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
  await p.getByLabel('Фотографии вещей', { exact: true }).setInputFiles([
    { buffer: front, name: 'front.png', mimeType: 'image/png' },
    { buffer: alt, name: 'back.webp', mimeType: 'image/webp' },
  ])
  await expect(p.getByText('Ракурс вещи №1')).toBeVisible({ timeout: 45000 })
  await click(p, 'Отдельная вещь')
  await expect(p.locator('.draft-link')).toHaveCount(2)
  await click(p, 'Одна вещь · разные ракурсы')
  await p.locator('.draft-link').click()
  await p.getByLabel('Название', { exact: true }).fill('Худи с принтом')
  await click(p, 'Подтвердить вещь')
  await click(p, 'В гардероб · 1 вещь')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await p.reload()
  await click(p, 'Худи с принтом')
  const image = p.locator('.preview-item img')
  const cover = await image.getAttribute('src')
  await click(p, 'Ракурс 2')
  await expect(image).not.toHaveAttribute('src', cover!)
  const other = await image.getAttribute('src')
  await click(p, 'На обложку')
  await p.locator('.angle-add input').setInputFiles(src)
  await expect(p.locator('.angle-strip button')).toHaveCount(3)
  await p.reload()
  await click(p, 'Худи с принтом')
  await expect(image).toHaveAttribute('src', other!)
  await click(p, 'Ракурс 3')
  await click(p, 'Удалить ракурс')
  await click(p, 'Удалить фото')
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
  await expect(p.locator('.store-list')).toContainText('км')
  await expect(p.locator('.store-stock')).toContainText('Витрина недоступна')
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
    { ...byAsset.hoodie, id: 'front', name: 'Перед', photo, source: 'photo' },
    { ...byAsset.hoodie, id: 'back', name: 'Спина', photo, source: 'photo', views: [photo] },
  ]
  await p.goto('/#profile')
  await p.getByRole('button', { name: /Данные и приватность/ }).click()
  await p
    .getByLabel('Копия гардероба')
    .setInputFiles({
      name: 'closet.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(v)),
    })
  await click(p, 'Заменить')
  await click(p, 'Восстановить')
  await click(p, 'Перед')
  await p.getByText('Объединить с другой карточкой').click()
  await p.locator('.angle-merge button').click()
  await click(p, 'Объединить')
  await expect(p.locator('.angle-strip button')).toHaveCount(3)
  await p.reload()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await click(p, 'Перед')
  await expect(p.locator('.angle-strip button')).toHaveCount(3)
})
