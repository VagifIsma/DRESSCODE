import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = async (p: Page, name: string) => button(p, name).click()
async function choose(
  p: Page,
  items = ['Ribbed sweater', 'Pleated trousers', 'Leather loafers', 'White sneakers'],
) {
  await p.goto('/')
  await click(p, 'Choose my items')
  for (const name of items) await click(p, name)
  await click(p, 'Build an outfit')
  await expect(p.getByText('From your wardrobe', { exact: true })).toBeVisible()
}
test('guest path, one-tap replacement, reload, intent and actual wear', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await choose(p)
  const old = await p.locator('.cutout.shoes').getAttribute('title')
  await click(p, 'Swap item')
  await p.locator('.product-row').filter({ hasText: old! }).click()
  const replacement = old === 'Leather loafers' ? 'White sneakers' : 'Leather loafers'
  await click(p, replacement)
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', replacement)
  await click(p, 'Save outfit')
  await click(p, "I'll wear this")
  await p.reload()
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', replacement)
  await click(p, 'Wardrobe')
  await click(p, 'Diary')
  await click(p, 'Did you wear it?')
  await click(p, 'Yes, I wore it')
  await click(p, 'Save')
  await expect(p.getByText('Days worn · 1')).toBeVisible()
  await click(p, 'Outfits')
  await expect(p.locator('.look-card')).toHaveCount(1)
  await click(p, 'Wardrobe')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
  expect(errors).toEqual([])
})
test('one dress + shoes; laundry; rain gap, manual weather survives a refresh', async ({ page: p }) => {
  await choose(p, ['Wrap dress', 'Mary Janes'])
  await expect(button(p, 'Next outfit')).toHaveCount(0)
  await p.getByRole('button', { name: /Weather and plans/ }).click()
  await click(p, 'Manual')
  await click(p, 'Rain')
  await click(p, 'Suggest an outfit')
  await expect(p.getByText(/No shoes available/)).toBeVisible()
  await click(p, 'Change plans')
  await click(p, 'Clear')
  await click(p, 'Suggest an outfit')
  await click(p, 'Wardrobe')
  await click(p, 'Mary Janes')
  await click(p, 'Send to laundry')
  await click(p, 'Today')
  await expect(p.getByText(/Add suitable shoes/)).toBeVisible()
  await click(p, 'Wardrobe')
  await click(p, 'In laundry · 1')
  await click(p, 'Return all from laundry')
  await click(p, 'Today')
  await p.reload()
  await expect(button(p, "I'll wear this")).toBeVisible()
})
test('account registration, two sessions, deletion and guest isolation', async ({
  page: p,
  browser,
  baseURL,
}) => {
  const username = 'tester-' + randomUUID().slice(0, 7),
    password = randomUUID()
  const second = await browser.newPage({ baseURL })
  await choose(p)
  await click(p, 'Profile')
  await click(p, 'Sign in or create account')
  await click(p, 'Register')
  await p.getByLabel('Username', { exact: true }).fill(username)
  await p.getByLabel('Password', { exact: true }).fill(password)
  await p
    .getByLabel('Confirm password', { exact: true })
    .fill(await p.getByLabel('Password', { exact: true }).inputValue())
  await p.getByRole('switch', { name: /Transfer guest/ }).click()
  const saved = p.waitForResponse(
    (res) => res.url().endsWith('/api/vault') && res.request().method() === 'PUT',
  )
  await click(p, 'Create account')
  expect((await saved).ok()).toBeTruthy()
  await second.goto('/#profile')
  await click(second, 'Sign in or create account')
  await second.getByLabel('Username', { exact: true }).fill(username)
  await second.getByLabel('Password', { exact: true }).fill(password)
  await button(second, 'Sign in').last().click()
  await expect(second.getByRole('heading', { name: username })).toBeVisible()
  await click(second, 'Wardrobe')
  await expect(second.locator('.closet-grid .mini')).toHaveCount(4)
  await click(second, 'Profile')
  await click(second, 'Account and sign out')
  await click(second, 'Sign out of account')
  await click(second, 'Sign out')
  await click(second, 'Wardrobe')
  await expect(button(second, 'Browse catalog')).toBeVisible()
  await second.close()
  await click(p, 'Account and sign out')
  await click(p, 'Delete account')
  await p.getByLabel('Enter password to confirm').fill(password)
  await click(p, 'Delete permanently')
  await click(p, 'Delete')
  await expect(button(p, 'Sign in or create account')).toBeVisible()
})
test('no sideways scrolling, readable headlines on different viewport widths', async ({ page: p }) => {
  await p.goto('/')
  for (const width of [320, 375, 390, 560, 768, 1024, 1440, 1920]) {
    await p.setViewportSize({ width, height: width < 600 ? 720 : 900 })
    await expect(button(p, 'Choose my items')).toBeVisible()
    expect(await p.evaluate(() => document.body.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    expect(
      await p.locator('.headline h1').evaluate((n) => n.scrollWidth - n.clientWidth),
    ).toBeLessThanOrEqual(1)
  }
})
test('keyboard and automated accessibility on the main screen, picker and profile', async ({
  page: p,
}) => {
  await p.goto('/')
  await button(p, 'Choose my items').focus()
  await p.keyboard.press('Enter')
  await expect(p.getByRole('dialog')).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await expect(button(p, 'Choose my items')).toBeFocused()
  for (const action of ['', 'Choose my items', 'Profile']) {
    if (action) await click(p, action)
    await p.waitForTimeout(450)
    const results = await new AxeBuilder({ page: p })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect.soft(results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
    if (action === 'Choose my items') await p.keyboard.press('Escape')
  }
})
test('AI photo import: isolated worker processes a catalog photo with manual correction', async ({
  page: p,
}) => {
  test.setTimeout(150000)
  await p.goto('/')
  await click(p, 'Add from photo')
  await p
    .locator('input[aria-label="Item photos"]')
    .setInputFiles(['public/wardrobe/oxford.webp', 'public/wardrobe/loafers.webp'])
  await expect(p.locator('.draft-link')).toHaveCount(2, { timeout: 110000 })
  await expect(p.locator('.draft-link').first()).toContainText('Shirt')
  await expect(p.locator('.draft-link').last()).toContainText('Shoes')
  await p.locator('.draft-link').first().click()
  await p.getByLabel('Name', { exact: true }).fill('Favorite shirt')
  await click(p, 'Confirm item')
  await p.locator('.draft-link').last().click()
  await click(p, 'Confirm item')
  await click(p, 'Add to wardrobe · 2 items')
  await expect(button(p, 'Favorite shirt')).toBeVisible()
  await p.reload()
  await expect(button(p, 'Favorite shirt')).toBeVisible()
})
test('offline reopening uses cached app and local closet', async ({ page: p, context }) => {
  await choose(p)
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await expect(button(p, "I'll wear this")).toBeVisible()
  await context.setOffline(true)
  await p.reload()
  await expect(button(p, "I'll wear this")).toBeVisible()
  await expect(p.getByText(/Offline/)).toBeVisible()
  await expect(p.locator('.cutout').first().locator('img')).toHaveJSProperty('complete', true)
  await context.setOffline(false)
})
