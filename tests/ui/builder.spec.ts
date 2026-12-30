import { test, expect, type Page } from '@playwright/test'
import { fixtureTest } from './fixtures'
const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click()
async function prime(p: Page) {
  await p.goto('/')
  await click(p, 'Choose my items')
  for (const i of [
    'Ribbed sweater',
    'Pleated trousers',
    'White sneakers',
    'Leather loafers',
    'Straight-leg jeans',
    'Chelsea boots',
  ])
    await click(p, i)
  await click(p, 'Build an outfit')
  await expect(button(p, "I'll wear this")).toBeVisible()
}

test('manual builder keeps the selected garment, completes a look and saves a named favorite', async ({
  page: p,
}) => {
  await prime(p)
  await click(p, 'Wardrobe')
  await click(p, 'Outfits')
  await click(p, 'Build an outfit')
  await click(p, 'Straight-leg jeans')
  await click(p, 'Complete outfit')
  await expect(p.getByRole('group', { name: /Outfit items.*Straight-leg jeans/ })).toBeVisible()
  await click(p, 'Leather loafers')
  if (!(await button(p, 'Save').isEnabled())) await click(p, 'Leather loafers')
  await p.getByLabel('Outfit name').fill('Weekend plans')
  await click(p, 'Save')
  await expect(p.getByRole('heading', { name: 'Weekend plans' })).toBeVisible()
  await p.reload()
  await p.locator('.look-open').click()
  await click(p, 'Wear today')
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Leather loafers')
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Straight-leg jeans')
})
test('natural description and a negative temperature are visible and correctable', async ({
  page: p,
}) => {
  await prime(p)
  await click(p, 'Plans and weather')
  await p.getByText('Describe your day in your own words').click()
  await p
    .getByLabel('Day description')
    .fill('Office this morning, dinner tonight, I want to wear these jeans')
  await click(p, 'Fill in from description')
  await expect(button(p, /Straight-leg jeans Unpin/)).toBeVisible()
  await p.getByLabel('Now, °C').fill('-2')
  await p.getByLabel('Later, °C').fill('-3')
  await click(p, 'Suggest an outfit')
  await expect(p.locator('.headline h1')).toContainText('From work to dinner')
  await expect(p.locator('.weather')).toContainText('-2°')
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Straight-leg jeans')
})
fixtureTest(
  'a city is searched locally and the hourly weather influences shoes',
  async ({ page: p }) => {
    await prime(p)
    await p.locator('.weather').click()
    await click(p, 'City forecast')
    await p.getByLabel('Search cities').fill('Baku')
    await button(p, /Baku Azerbaijan/)
      .first()
      .click()
    await expect(p.locator('.weather-summary')).toContainText('13°')
    await click(p, 'Suggest an outfit')
    await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Chelsea boots')
    await p.reload()
    await expect(p.locator('.weather')).toContainText('Baku')
  },
)
