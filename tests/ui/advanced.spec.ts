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
  items = ['Red dress', 'White sneakers', 'Ribbed sweater', 'Pleated trousers'],
) {
  await p.goto('/')
  await click(p, 'Choose my items')
  for (const name of items) await click(p, name)
  await click(p, 'Build an outfit')
  await expect(button(p, "I'll wear this")).toBeVisible()
}

test('T04 change dress to separates, undo, preserve a pin through laundry undo', async ({ page: p }) => {
  await choose(p)
  if (!(await p.locator('.artboard .one').count())) await click(p, 'Next outfit')
  const one = p.locator('.artboard .one')
  await one.click()
  await click(p, /Rebuild without this item/)
  await expect(p.locator('.artboard .bottom')).toBeVisible()
  await click(p, 'Undo')
  await one.click()
  await click(p, 'Pin')
  await expect(p.locator('.one.pinned')).toBeVisible()
  await one.click()
  await click(p, 'In laundry')
  await expect(p.locator('.artboard .bottom')).toBeVisible()
  await click(p, 'Undo')
  await expect(p.locator('.one.pinned')).toBeVisible()
  await p.reload()
  await expect(p.locator('.one.pinned')).toBeVisible()
})
fixtureTest('T14 live edition, opt-out and a reversible bold look', async ({ page: p }) => {
  await choose(p)
  await click(p, 'Profile')
  await click(p, 'Settings')
  await p.getByText(/Style tip · Test style tip/).click()
  await click(p, /Try “Bolder”/)
  await click(p, 'Suggest an outfit')
  await expect(p.locator('.trend-feedback')).toBeVisible()
  await click(p, 'As usual')
  await expect(p.locator('.trend-feedback')).toHaveCount(0)
  await click(p, 'Profile')
  await click(p, 'Settings')
  await p.getByText(/Style tip · Test style tip/).click()
  await click(p, 'Hide tip')
  await expect(p.locator('.personal-settings details')).toHaveCount(0)
  // Reuse the last valid edition with the service worker in control.
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await p.context().setOffline(true)
  await p.reload()
  await click(p, 'Settings')
  await expect(button(p, /My style/)).toBeVisible()
  await expect(p.locator('.personal-settings details')).toHaveCount(0)
  await click(p, /My style/)
  await click(p, 'Restore hidden tips')
  await click(p, 'Save')
  await expect(p.locator('.personal-settings details')).toContainText('Test style tip')
  await p.context().setOffline(false)
})
fixtureTest(
  'an anchored shop uses matching items only, paid items require a request and respect hiding',
  async ({ page: p }) => {
    await choose(p)
    await click(p, 'Wardrobe')
    await click(p, 'Ribbed sweater')
    await click(p, 'What goes with this?')
    await click(p, 'Striped shirt')
    await expect(p.getByText(/replace a pinned item/)).toBeVisible()
    await click(p, 'Nearby stores')
    await expect(button(p, 'Find in stores')).toBeVisible()
    await expect(p.locator('.sponsor')).toHaveCount(0)
    await p.getByLabel('Size', { exact: true }).fill('M')
    await click(p, 'Find in stores')
    await expect(p.locator('.sponsor')).toHaveText(/Sponsored/)
    await expect(p.locator('dialog[open]').last().getByText('Chinos', { exact: true })).toBeVisible()
    await click(p, 'Hide offer')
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
  await click(p, 'Ribbed sweater')
  await click(p, 'Add to favorites')
  await expect(button(p, 'Remove from favorites')).toBeVisible()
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
  await click(p, 'Ribbed sweater')
  await click(p, 'Delete item')
  await click(p, 'Delete')
  await expect(button(p, 'Browse catalog')).toBeVisible()
  expect(await count()).toBe(0)
})

test('PWA downloads vision once, recognizes a shirt offline then deletes only its models', async ({
  page: p,
  context,
}) => {
  test.setTimeout(125000)
  await p.goto('/#profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(p, /Install app/)
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await click(p, 'Download photo recognition')
  await expect(p.getByText('Photo recognition is available offline')).toBeVisible({ timeout: 65000 })
  await context.setOffline(true)
  await p.goto('/#today')
  await p.reload()
  await click(p, 'Add from photo')
  await p.getByLabel('Item photos', { exact: true }).setInputFiles('public/wardrobe/oxford.webp')
  await expect(p.locator('.draft-link')).toContainText('Shirt', { timeout: 45000 })
  await p.locator('.draft-link').click()
  await click(p, 'Confirm item')
  await click(p, 'Add to wardrobe · 1 item')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await click(p, 'Profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(p, /Install app/)
  await click(p, /Free up space/)
  await click(p, 'Delete models')
  await expect(button(p, 'Download photo recognition')).toBeVisible()
  await click(p, 'Close')
  await click(p, 'Wardrobe')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(1)
  await context.setOffline(false)
})

test('look PNG is a fully rendered 4:5 download', async ({ page: p }) => {
  await choose(p)
  await click(p, 'Save outfit')
  await click(p, 'Wardrobe')
  await click(p, 'Outfits')
  await p.locator('.look-open').click()
  await click(p, 'Save as image')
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
  const [file] = await Promise.all([p.waitForEvent('download'), click(p, 'Download PNG')])
  expect(file.suggestedFilename()).toBe('dresscode-look.png')
  expect((await readFile(await file.path())).byteLength).toBeGreaterThan(40000)
})
