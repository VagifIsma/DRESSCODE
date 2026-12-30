import { expect } from '@playwright/test'
import { fixtureTest as test } from './fixtures'

test('forecast, private collection and theme persist across navigation', async ({ page }) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  await page.goto('/')
  await page.getByTitle('Weather and plans').click()
  await button('Choose Baku').click()
  await expect(page.getByText(/Feels like 13°/).first()).toBeVisible()
  await button('Suggest an outfit').click()
  await expect(page.getByTitle('Weather and plans')).toContainText('13°')
  await button('Wardrobe').click()
  for (const item of ['Outfits', 'Diary', 'Studio', 'Items']) await button(item).click()
  await button('Ideas').click()
  await button('Community').click()
  await expect(page).toHaveURL(/#community$/)
  await page.goBack()
  await expect(button('For you')).toHaveAttribute('aria-pressed', 'true')
  await button('Profile').click()
  await expect(page.getByText('Sizes and measurements')).toHaveCount(0)
  await button('Settings').click()
  await expect(page.getByText('Sizes and measurements')).toBeVisible()
  await button('Dark mode').click()
  await page.reload()
  await expect(button('Light mode')).toBeVisible()
  await button('Today').click()
  await expect(page.getByTitle('Weather and plans')).toContainText('Baku')
})

test('street map only loads on request and closes without losing the store map', async ({ page }) => {
  await page.route('https://www.openstreetmap.org/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'Street map' }),
  )
  await page.goto('/#map')
  const map = page.locator('iframe[title^="Street map"]')
  await expect(page.locator('.store-pin')).toHaveCount(5)
  await expect(map).toHaveCount(0)
  await page.getByRole('button', { name: /Open street map/ }).click()
  await expect(map).toHaveAttribute(
    'src',
    /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?.*bbox=/,
  )
  await expect(page.locator('.store-pin')).toHaveCount(0)
  await page.getByRole('button', { name: /Close street map/ }).click()
  await expect(page.locator('.store-pin')).toHaveCount(5)
})
