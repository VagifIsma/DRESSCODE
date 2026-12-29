import { expect } from '@playwright/test'
import { fixtureTest as test } from './fixtures'
test('Visual search matches a local photo to the catalog and to owned pieces', async ({ page }) => {
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('Choose my items')
  for (const name of ['Striped shirt', 'Pleated trousers', 'White sneakers']) await click(name)
  await click('Build an outfit')
  await click('Wardrobe')
  await click('Visual search')
  const section = page.locator('.dc-visual')
  const writes: string[] = []
  page.on('request', (r) => {
    if (r.method() !== 'GET' && r.method() !== 'HEAD') writes.push(r.url())
  })
  await section.getByLabel('Reference photo').setInputFiles('public/wardrobe/oxford.webp')
  await click('Compare images')
  const first = section.locator('.mini').first()
  await expect(first).toHaveAttribute('aria-label', 'Striped shirt', { timeout: 40000 })
  await section.getByLabel('Search in').selectOption('catalog')
  await click('Compare images')
  await expect(first).toHaveAttribute('aria-label', 'Striped shirt', { timeout: 35000 })
  expect(writes).toEqual([])
  await click('Close visual search')
  await click('Visual search')
  await expect(section.locator('.mini')).toHaveCount(0)
})
