import { sampleStock } from '../../src/domain/market'
import test, { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click()
const photos = (p: Page) => p.getByLabel('Фотографии вещей', { exact: true })
const toggle = (p: Page, name: RegExp) => p.getByRole('switch', { name }).click()
const start = async (p: Page) => {
  await p.goto('/')
  await click(p, 'Выбрать свои вещи')
  for (const i of ['Джемпер в рубчик', 'Брюки с защипами', 'Белые кеды', 'Ботинки челси'])
    await click(p, i)
  await click(p, 'Собрать образ')
  await expect(button(p, 'Надену')).toBeVisible()
}

test('T08 eight photos and two broken files, partial confirmation and late cancellation', async ({
  page: p,
}) => {
  test.setTimeout(280000)
  const good = ['cream', 'trousers', 'loafers', 'bomber', 'oxford', 'jeans', 'sneakers', 'wrap']
  await p.goto('/')
  await click(p, 'Добавить по фото')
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
  await expect(button(p, 'Повторить')).toHaveCount(2)
  for (let index = 0; index < 8; index++) {
    await p.locator('.draft-link').nth(index).click()
    await p.getByLabel('Название', { exact: true }).fill('Вещь ' + (index + 1))
    await click(p, 'Подтвердить вещь')
  }
  await click(p, 'В гардероб · 8 вещей')
  await expect(button(p, 'Повторить')).toHaveCount(2)
  await button(p, 'Повторить').first().click()
  await expect(button(p, 'Повторить')).toHaveCount(2)
  await click(p, 'Удалить снимок 1')
  await click(p, 'Удалить снимок 1')
  await photos(p).setInputFiles('public/wardrobe/hoodie.webp')
  await click(p, 'Удалить снимок 1')
  await click(p, 'Закрыть')
  await click(p, 'Гардероб')
  await p.reload()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(8)
})

test('a draft can be resumed after navigating away, then deleted by confirming it', async ({
  page: p,
}) => {
  await p.goto('/')
  await click(p, 'Добавить по фото')
  await toggle(p, /Запоминать черновики/)
  await toggle(p, /Убрать фон/)
  await photos(p).setInputFiles('public/wardrobe/ruby.webp')
  await p.locator('.draft-link').click()
  await p.getByLabel('Название', { exact: true }).fill('Летнее платье')
  await click(p, 'Платья')
  await click(p, 'Подтвердить вещь')
  await expect(button(p, 'В гардероб · 1 вещь')).toBeEnabled()
  await click(p, 'Закрыть')
  await p.reload()
  await click(p, 'Добавить по фото')
  await expect(p.getByText(/Черновики восстановлены/)).toBeVisible()
  await click(p, 'В гардероб · 1 вещь')
  await expect(button(p, 'Летнее платье')).toBeVisible()
  await p.reload()
  await click(p, 'По фото')
  await expect(button(p, 'Выбрать фотографии JPEG, PNG, WebP · до 18 МБ')).toBeVisible()
  await expect(p.locator('.draft-link')).toHaveCount(0)
})

test('shop compares a photo without saving it and labels partner offers', async ({ page: p }) => {
  await start(p)
  await click(p, 'Гардероб')
  await click(p, /Проверить покупку/)
  await click(p, 'Проверить по фото')
  await toggle(p, /Убрать фон/)
  await photos(p).setInputFiles('public/wardrobe/oxford.webp')
  await p.locator('.draft-link').click()
  await p.getByLabel('Название', { exact: true }).fill('Пробная рубашка')
  await click(p, 'Подтвердить вещь')
  await click(p, 'Сравнить с гардеробом')
  await expect(p.getByText('Пробная рубашка', { exact: true })).toBeVisible()
  await expect(p.getByText(/Сочетание 1 из/)).toBeVisible()
  await p.route('**/api/stock', (route) => route.fulfill({ json: { rows: sampleStock(Date.now()) } }))
  await click(p, 'Магазины рядом')
  await expect(button(p, 'Показать пример')).toHaveCount(0)
  await click(p, 'Найти в магазинах')
  await expect(p.locator('.sponsor')).toContainText('Реклама')
  await expect(button(p, /Уточнить у магазина/)).toBeVisible()
  await click(p, 'Скрыть предложение')
  await expect(p.locator('.sponsor')).toHaveCount(0)
  await click(p, 'Закрыть')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
  await expect(button(p, 'Пробная рубашка')).toHaveCount(0)
})

test('T16 guest backup, explicit clear and restore, an invalid backup is rejected', async ({
  page: p,
}) => {
  await start(p)
  await click(p, 'Профиль')
  await click(p, /Данные и приватность/)
  const [download] = await Promise.all([p.waitForEvent('download'), click(p, /Скачать копию/)])
  const original = await readFile(await download.path())
  await click(p, /Удалить местные данные/)
  await click(p, 'Удалить всё')
  await expect(button(p, 'Выбрать свои вещи')).toBeVisible()
  await click(p, 'Профиль')
  await click(p, /Данные и приватность/)
  const input = p.getByLabel('Копия гардероба')
  await input.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(p.getByRole('alert')).toContainText('Не удалось прочитать')
  await input.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: original })
  await click(p, 'Заменить')
  await click(p, 'Восстановить')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
  await p.reload()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
})
