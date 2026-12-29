import test, { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { fresh, localDate } from '../../src/domain/model'
import { byAsset } from '../../src/domain/catalog'

async function sample() {
  const v = fresh(localDate(new Date(), 'Asia/Baku'))
  const picture =
    'data:image/webp;base64,' + (await readFile('public/wardrobe/oxford.webp')).toString('base64')
  v.items = [
    { ...byAsset.oxford, name: 'Своя рубашка', source: 'photo', photo: picture },
    byAsset.jeans,
    byAsset.sneakers,
  ]
  return {
    picture,
    v,
    file: { name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(v)) },
  }
}

const btn = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
async function first(p: Page, version: 2 | 3 = 3) {
  const { v, picture, file } = await sample()
  await p.goto('/licenses.txt')
  await p.evaluate(
    ({ v, version, picture }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('dresscode-v1', version)
        open.onupgradeneeded = () => {
          for (const store of version === 3
            ? ['data', 'meta', 'drafts', 'photos']
            : ['data', 'meta', 'drafts'])
            open.result.createObjectStore(store)
        }
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction(db.objectStoreNames, 'readwrite')
          const data = tx.objectStore('data')
          if (version === 3) {
            const id = v.items[0].id
            v.items[0].photo = undefined
            data.put(
              { key: 'guest', stamp: 'test-v3', vault: v, pictures: [id], revision: 0, dirty: false },
              'guest',
            )
            tx.objectStore('photos').put(picture, ['guest', id])
          } else {
            // Pre-release data with an incomplete header, in this test's private database.
            data.put({ key: 'guest', stamp: 'bad', vault: { version: 1, items: [] } }, 'guest')
          }
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
        open.onerror = () => reject(open.error)
      }),
    { v, version, picture },
  )
  await p.goto('/#closet')
  return { file, picture }
}

test('T09 legacy photos migrate into bounded parts and one missing part leaves the wardrobe usable', async ({
  page: p,
}) => {
  const { picture, file } = await first(p)
  await btn(p, 'Своя рубашка').click()
  await btn(p, 'В любимые').click()
  await expect(btn(p, 'Убрать из любимых')).toBeVisible()
  await p.reload()
  const img = p.locator('.closet-grid .mini').filter({ hasText: 'Своя рубашка' }).locator('img')
  await expect(img).toHaveAttribute('src', picture)
  const stats = await p.evaluate(
    () =>
      new Promise<{ sizes: number[]; photos: number }>((resolve, reject) => {
        const open = indexedDB.open('dresscode-v1')
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction('parts', 'readwrite')
          const store = tx.objectStore('parts')
          let photos = 0
          const sizes: number[] = []
          const request = store.openCursor()
          request.onsuccess = () => {
            const row = request.result
            if (!row) return
            sizes.push(row.value.length)
            if ((row.key as IDBValidKey[])[1] === 'photo' && ++photos === 1) row.delete()
            row.continue()
          }
          tx.oncomplete = () => {
            db.close()
            resolve({ sizes, photos })
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
  )
  expect(Math.max(...stats.sizes)).toBeLessThanOrEqual(24576)
  expect(stats.photos).toBeGreaterThan(1)
  await p.reload()
  await expect(p.getByText(/Часть фото недоступна/)).toBeVisible()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(3)
  await btn(p, 'Данные и копия').click()
  await p.getByLabel('Копия гардероба').setInputFiles(file)
  await btn(p, 'Заменить').click()
  await btn(p, 'Восстановить').click()
  await expect(img).toHaveAttribute('src', picture)
  await p.reload()
  await expect(img).toHaveAttribute('src', picture)
  await expect(p.getByText(/Часть фото недоступна/)).toHaveCount(0)
})

test('T16 recovery refuses a bad file, waits for confirmation and restores a complete guest copy', async ({
  page: p,
}) => {
  const { picture, file } = await first(p, 2)
  const input = p.getByLabel('Файл для восстановления')
  await expect(p.getByRole('heading', { name: 'Шкаф не открылся' })).toBeVisible()
  await expect(btn(p, 'Выбрать свои вещи')).toHaveCount(0)
  await input.setInputFiles({ ...file, buffer: Buffer.from('{}') })
  await expect(p.getByRole('alert')).toContainText('Не удалось прочитать')
  await input.setInputFiles(file)
  await expect(p.getByText(/3 вещи · Образов/)).toBeVisible()
  await btn(p, 'Отмена').click()
  await p.reload()
  await input.setInputFiles(file)
  await btn(p, 'Заменить местный шкаф').click()
  await expect(btn(p, 'Своя рубашка')).toBeVisible()
  await p.reload()
  await expect(btn(p, 'Своя рубашка').locator('img')).toHaveAttribute('src', picture)
  await expect(p.locator('.closet-grid .mini')).toHaveCount(3)
})
