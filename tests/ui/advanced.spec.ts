import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { fixtureTest } from './fixtures'
import { fresh, localDate } from '../../src/domain/model'
import { byAsset } from '../../src/domain/catalog'

const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click({ timeout: 10000 })
async function choose(
  p: Page,
  items = ['Красное платье', 'Белые кеды', 'Джемпер в рубчик', 'Брюки с защипами'],
) {
  await p.goto('/')
  await click(p, 'Выбрать свои вещи')
  for (const name of items) await click(p, name)
  await click(p, 'Собрать образ')
  await expect(button(p, 'Надену')).toBeVisible()
}

test('T04 change dress to separates, undo, preserve a pin through laundry undo', async ({ page: p }) => {
  await choose(p)
  if (!(await p.locator('.artboard .one').count())) await click(p, 'Следующий образ')
  const one = p.locator('.artboard .one')
  await one.click()
  await click(p, /Пересобрать без этой вещи/)
  await expect(p.locator('.artboard .bottom')).toBeVisible()
  await click(p, 'Отменить')
  await one.click()
  await click(p, 'Закрепить')
  await expect(p.locator('.one.pinned')).toBeVisible()
  await one.click()
  await click(p, 'В стирке')
  await expect(p.locator('.artboard .bottom')).toBeVisible()
  await click(p, 'Отменить')
  await expect(p.locator('.one.pinned')).toBeVisible()
  await p.reload()
  await expect(p.locator('.one.pinned')).toBeVisible()
})
fixtureTest('T14 live edition, opt-out and a reversible bold look', async ({ page: p }) => {
  await choose(p)
  await click(p, 'Профиль')
  await expect(p.getByRole('heading', { name: 'Тестовый приём' })).toBeVisible()
  await click(p, /Попробовать «Смелее»/)
  await click(p, 'Подобрать образ')
  await expect(p.locator('.trend-feedback')).toBeVisible()
  await click(p, 'Как обычно')
  await expect(p.locator('.trend-feedback')).toHaveCount(0)
  await click(p, 'Профиль')
  await click(p, 'Скрыть приём')
  await expect(p.locator('.trend')).toHaveCount(0)
  // Reuse the last valid edition with the service worker in control.
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await p.context().setOffline(true)
  await p.reload()
  await expect(button(p, /Мой стиль/)).toBeVisible()
  await expect(p.locator('.trend')).toHaveCount(0)
  await click(p, /Мой стиль/)
  await click(p, 'Вернуть скрытые приёмы')
  await click(p, 'Сохранить')
  await expect(p.locator('.trend')).toContainText('Тестовый приём')
  await p.context().setOffline(false)
})
fixtureTest(
  'an anchored shop uses matching items only, paid items require a request and respect hiding',
  async ({ page: p }) => {
    await choose(p)
    await click(p, 'Гардероб')
    await click(p, 'Джемпер в рубчик')
    await click(p, 'Что к ней подойдёт?')
    await click(p, 'Рубашка в полоску')
    await expect(p.getByText(/занимает место закреплённой/)).toBeVisible()
    await click(p, 'Магазины рядом')
    await expect(button(p, 'Найти в магазинах')).toBeVisible()
    await expect(p.locator('.sponsor')).toHaveCount(0)
    await p.getByLabel('Размер', { exact: true }).fill('M')
    await click(p, 'Найти в магазинах')
    await expect(p.locator('.sponsor')).toHaveText(/Реклама/)
    await expect(
      p.locator('dialog[open]').last().getByText('Брюки чинос', { exact: true }),
    ).toBeVisible()
    await click(p, 'Скрыть предложение')
    await expect(p.locator('.sponsor')).toHaveCount(0)
  },
)
test('T09 local photos survive a v2 upgrade, edits touch one copy and deletion releases it', async ({
  page: p,
}) => {
  const data =
    'data:image/webp;base64,' + (await readFile('public/wardrobe/cream.webp')).toString('base64')
  const vault = fresh(localDate(new Date(), 'Asia/Baku'))
  vault.items = [{ ...byAsset.cream, photo: data, source: 'photo' }]
  // Seed our own isolated test origin with the previous release's data layout.
  await p.goto('/licenses.txt')
  await p.evaluate(
    (v) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('dresscode-v1', 2)
        req.onupgradeneeded = () => {
          for (const store of ['data', 'meta', 'drafts']) req.result.createObjectStore(store)
        }
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction('data', 'readwrite')
          tx.objectStore('data').put(
            { key: 'guest', vault: v, revision: 0, stamp: 'old', dirty: false },
            'guest',
          )
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      }),
    vault,
  )
  await p.goto('/#closet')
  await click(p, 'Джемпер в рубчик')
  await click(p, 'В любимые')
  await expect(button(p, 'Убрать из любимых')).toBeVisible()
  await p.reload()
  const image = p.locator('.closet-grid .mini img')
  expect(await image.getAttribute('src')).toEqual(data)
  const count = () =>
    p.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const req = indexedDB.open('dresscode-v1')
          req.onsuccess = () => {
            const db = req.result
            const photos = db.transaction('photos').objectStore('photos').count()
            photos.onsuccess = () => {
              db.close()
              resolve(photos.result)
            }
          }
        }),
    )
  expect(await count()).toBe(1)
  await click(p, 'Джемпер в рубчик')
  await click(p, 'Удалить вещь')
  await click(p, 'Удалить')
  await expect(button(p, 'Открыть каталог')).toBeVisible()
  expect(await count()).toBe(0)
})

test('PWA downloads vision once, recognizes a shirt offline then deletes only its models', async ({
  page: p,
  context,
}) => {
  test.setTimeout(125000)
  await p.goto('/#profile')
  await click(p, /Установить приложение/)
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await click(p, 'Загрузить распознавание')
  await expect(p.getByText('Распознавание доступно без сети')).toBeVisible({ timeout: 65000 })
  await context.setOffline(true)
  await p.goto('/#today')
  await p.reload()
  await click(p, 'Добавить по фото')
  await p.getByLabel('Фотографии вещей', { exact: true }).setInputFiles('public/wardrobe/oxford.webp')
  await expect(p.locator('.draft-link')).toContainText('Рубашка', { timeout: 45000 })
  await p.locator('.draft-link').click()
  await click(p, 'Подтвердить вещь')
  await click(p, 'В гардероб · 1 вещь')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await click(p, 'Профиль')
  await click(p, /Установить приложение/)
  await click(p, /Освободить место/)
  await click(p, 'Удалить модели')
  await expect(button(p, 'Загрузить распознавание')).toBeVisible()
  await click(p, 'Закрыть')
  await click(p, 'Гардероб')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await context.setOffline(false)
})

test('look PNG is a fully rendered 4:5 download', async ({ page: p }) => {
  await choose(p)
  await click(p, 'Сохранить образ')
  await click(p, 'Образы')
  await p.locator('.look-open').click()
  await click(p, 'Сохранить картинкой')
  const poster = p.locator('.look-poster')
  await expect(poster).toHaveJSProperty('naturalWidth', 1080)
  await expect(poster).toHaveJSProperty('naturalHeight', 1350)
  const filled = await poster.evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement('canvas')
    canvas.width = 108
    canvas.height = 135
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, 108, 135)
    const d = ctx.getImageData(0, 20, 108, 80).data
    let occupied = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] < 222 || d[i + 1] < 215) occupied++
    return occupied
  })
  expect(filled).toBeGreaterThan(400)
  const [file] = await Promise.all([p.waitForEvent('download'), click(p, 'Скачать PNG')])
  expect(file.suggestedFilename()).toBe('dresscode-look.png')
  expect((await readFile(await file.path())).byteLength).toBeGreaterThan(40000)
})
