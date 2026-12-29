import test, { expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fresh, localDate } from '../../src/domain/model'
import { byAsset } from '../../src/domain/catalog'

const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click()
const account = () => ({ login: 'test-' + randomUUID().slice(0, 12), secret: randomUUID() })
async function signIn(p: Page, { login, secret }: ReturnType<typeof account>, create = false) {
  await p.goto('/#profile')
  await click(p, 'Войти или создать аккаунт')
  if (create) await click(p, 'Регистрация')
  await p.getByLabel('Логин', { exact: true }).fill(login)
  await p.getByLabel('Пароль', { exact: true }).fill(secret)
  await button(p, create ? 'Создать аккаунт' : 'Войти')
    .last()
    .click()
  await expect(p.getByRole('heading', { name: login })).toBeVisible()
}
async function remove(p: Page, secret: string) {
  await click(p, 'Аккаунт и выход')
  await click(p, 'Удалить аккаунт')
  await p.getByLabel('Пароль для подтверждения').fill(secret)
  await click(p, 'Удалить навсегда')
  await click(p, 'Удалить')
  await expect(button(p, 'Войти или создать аккаунт')).toBeVisible()
}
test('T10 different accounts on the same device, change password and sign out offline', async ({
  page: p,
  context,
}) => {
  test.setTimeout(115000)
  const a = account(),
    b = account(),
    next = randomUUID()
  await signIn(p, a, true)
  await click(p, 'Аккаунт и выход')
  await click(p, 'Сменить пароль')
  await p.getByLabel('Текущий пароль').fill(a.secret)
  await p.getByLabel('Новый пароль').fill(next)
  await click(p, 'Сохранить пароль')
  await expect(p.getByText(/Пароль изменён/)).toBeVisible()
  await click(p, 'Гардероб')
  await click(p, 'Открыть каталог')
  await click(p, 'Кожаные лоферы')
  const ready = p.waitForResponse(
    (r) => r.url().endsWith('/api/vault') && r.request().method() === 'PUT',
  )
  await click(p, 'В гардероб')
  expect((await ready).ok()).toBeTruthy()
  await click(p, 'Профиль')
  await context.setOffline(true)
  await expect(p.getByText(/Без сети/)).toBeVisible()
  await click(p, 'Аккаунт и выход')
  await click(p, 'Выйти из аккаунта')
  await click(p, 'Выйти')
  await expect(button(p, 'Войти или создать аккаунт')).toBeVisible()
  const loggedOut = p.waitForResponse((r) => r.url().endsWith('/api/logout'))
  await context.setOffline(false)
  expect((await loggedOut).ok()).toBeTruthy()
  await signIn(p, b, true)
  await click(p, 'Гардероб')
  await expect(button(p, 'Открыть каталог')).toBeVisible()
  await expect(button(p, 'Кожаные лоферы')).toHaveCount(0)
  await click(p, 'Профиль')
  await remove(p, b.secret)
  await signIn(p, { login: a.login, secret: next })
  await click(p, 'Гардероб')
  await expect(button(p, 'Кожаные лоферы')).toBeVisible()
  await click(p, 'Профиль')
  await remove(p, next)
})
test('account removed on another device clears the local account after sync', async ({
  page: p,
  browser,
  baseURL,
}) => {
  const other = await browser.newPage({ baseURL })
  const a = account()
  try {
    await signIn(p, a, true)
    await signIn(other, a)
    await remove(other, a.secret)
    await click(p, 'Аккаунт и выход')
    await click(p, 'Синхронизировать')
    await expect(button(p, 'Войти или создать аккаунт')).toBeVisible()
    await expect(p.getByRole('heading', { name: a.login })).toHaveCount(0)
  } finally {
    await other.close()
  }
})

test('T09 offline edits survive restart and merging respects a deletion and two devices adding garments', async ({
  page: p,
  context,
  browser,
  baseURL,
}) => {
  test.setTimeout(115000)
  p.setDefaultTimeout(15000)
  const account1 = account()
  const remote = await browser.newPage({ baseURL })
  const waitPut = (page: Page) =>
    page.waitForResponse((r) => r.url().endsWith('/api/vault') && r.request().method() === 'PUT')
  try {
    await signIn(p, account1, true)
    await click(p, 'Гардероб')
    await click(p, 'Открыть каталог')
    await click(p, 'Ботинки челси')
    const first = waitPut(p)
    await click(p, 'В гардероб')
    expect((await first).status()).toBe(200)
    await signIn(remote, account1)
    await click(remote, 'Гардероб')
    await expect(button(remote, 'Ботинки челси')).toBeVisible()
    await p.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await expect(p.getByText(/Без сети/)).toBeVisible()
    const offlineWrites: string[] = []
    p.on('request', (request) => {
      if (request.method() === 'PUT' && request.url().endsWith('/api/vault'))
        offlineWrites.push(request.url())
    })
    await p.locator('.title-actions .primary').click()
    await click(p, 'Рубашка в полоску')
    await click(p, 'В гардероб')
    // The catalog also has a matching button. The dialog closes after the durable write.
    await expect(p.getByRole('dialog')).toHaveCount(0)
    const savedShirt = p
      .locator('.closet-grid')
      .getByRole('button', { name: 'Рубашка в полоску', exact: true })
    await expect(savedShirt).toBeVisible()
    await p.reload()
    await expect(savedShirt).toBeVisible()
    await expect(p.getByText(/Без сети/)).toBeVisible()
    await click(remote, 'Ботинки челси')
    await click(remote, 'Удалить вещь')
    const deleted = waitPut(remote)
    await click(remote, 'Удалить')
    expect((await deleted).ok()).toBeTruthy()
    await click(remote, 'Открыть каталог')
    await click(remote, 'Кожаные лоферы')
    const saved = waitPut(remote)
    await click(remote, 'В гардероб')
    expect((await saved).ok()).toBeTruthy()
    expect(offlineWrites).toEqual([])
    await context.setOffline(false)
    await p.getByRole('button', { name: /Проверить синхронизацию/ }).click()
    await click(p, /Объединить изменения/)
    const merged = waitPut(p)
    await click(p, 'Объединить')
    expect((await merged).status()).toBe(200)
    await click(p, 'Закрыть')
    for (const device of [p, remote]) {
      await device.reload()
      await expect(button(device, 'Кожаные лоферы')).toBeVisible()
      await expect(button(device, 'Рубашка в полоску')).toBeVisible()
      await expect(button(device, 'Ботинки челси')).toHaveCount(0)
    }
    await click(p, 'Профиль')
    await remove(p, account1.secret)
  } finally {
    await context.setOffline(false)
    await remote.close()
  }
})

test('T09 a missing local picture is repaired from the account without uploading lost data', async ({
  page: p,
}) => {
  test.setTimeout(95000)
  const a = account()
  await signIn(p, a, true)
  await click(p, /Данные и приватность/)
  const v = fresh(localDate(new Date(), 'Asia/Baku'))
  const picture =
    'data:image/webp;base64,' + (await readFile('public/wardrobe/oxford.webp')).toString('base64')
  v.items = [
    { ...byAsset.oxford, name: 'Своя рубашка', source: 'photo', photo: picture },
    byAsset.jeans,
    byAsset.sneakers,
  ]
  await p.getByLabel('Копия гардероба').setInputFiles({
    name: 'copy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(v)),
  })
  await click(p, 'Заменить')
  const upload = p.waitForResponse(
    (r) => r.url().endsWith('/api/vault') && r.request().method() === 'PUT',
  )
  await click(p, 'Восстановить')
  expect((await upload).ok()).toBeTruthy()
  await click(p, 'Профиль')
  await click(p, 'Аккаунт и выход')
  await expect(p.getByText('Синхронизация включена', { exact: true })).toBeVisible()
  await click(p, 'Закрыть')
  await click(p, 'Гардероб')
  const strip = async (kind: 'photo' | 'data') =>
    p.evaluate(
      (kind) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('dresscode-v1')
          open.onsuccess = () => {
            const db = open.result
            const tx = db.transaction('parts', 'readwrite')
            const request = tx.objectStore('parts').openCursor()
            request.onsuccess = () => {
              const row = request.result
              if (!row) {
                reject(new Error('missing fixture'))
                return
              }
              if ((row.key as IDBValidKey[])[1] === kind) row.delete()
              else row.continue()
            }
            tx.oncomplete = () => {
              db.close()
              resolve()
            }
            tx.onabort = () => reject(tx.error)
          }
        }),
      kind,
    )
  await strip('photo')
  let uploads = 0
  p.on('request', (r) => {
    if (r.url().endsWith('/api/vault') && r.method() === 'PUT') uploads++
  })
  const remote = p.waitForResponse(
    (r) => r.url().endsWith('/api/vault') && r.request().method() === 'GET',
  )
  await p.reload()
  expect((await remote).ok()).toBeTruthy()
  await expect(button(p, 'Своя рубашка').locator('img')).toHaveAttribute('src', picture)
  await expect(p.getByText(/Часть фото недоступна/)).toHaveCount(0)
  await strip('data')
  await p.reload()
  await click(p, 'Проверить копию аккаунта')
  await expect(p.getByText(/3 вещи · Образов/)).toBeVisible()
  await click(p, 'Заменить местный шкаф')
  await expect(button(p, 'Своя рубашка').locator('img')).toHaveAttribute('src', picture)
  expect(uploads).toBe(0)
  await click(p, 'Профиль')
  await remove(p, a.secret)
})

test('T09 lost acknowledgement retries an identical wardrobe without a conflict or extra revision', async ({
  page: p,
}) => {
  const a = account()
  await signIn(p, a, true)
  await click(p, 'Гардероб')
  await click(p, 'Открыть каталог')
  await click(p, 'Ботинки челси')
  // Abort at the fetch boundary after the real server commits. Route interception
  // is not reliable for requests controlled by a service worker on every engine.
  await p.evaluate(() => {
    const send = window.fetch.bind(window)
    window.fetch = async (target, options) => {
      const response = await send(target, options)
      if (options?.method === 'PUT' && response.url.endsWith('/api/vault')) {
        window.fetch = send
        if (!response.ok) return response
        const result = await response.json()
        document.documentElement.dataset.lostReceipt = String(result.revision)
        throw new TypeError('Lost acknowledgement')
      }
      return response
    }
  })
  await click(p, 'В гардероб')
  await expect(p.locator('html')).toHaveAttribute('data-lost-receipt', '2')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  const retry = p.waitForResponse(
    (r) => r.url().endsWith('/api/vault') && r.request().method() === 'PUT',
  )
  await p.reload()
  const second = await retry
  expect(second.ok()).toBeTruthy()
  expect(await second.json()).toEqual({ revision: 2 })
  await expect(button(p, 'Ботинки челси')).toBeVisible()
  await expect(button(p, /Проверить синхронизацию/)).toHaveCount(0)
  await click(p, 'Профиль')
  await remove(p, a.secret)
})
