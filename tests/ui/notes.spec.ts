import { test, expect, type Page } from '@playwright/test'
import { fixtureTest } from './fixtures'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => button(p, name).click()
async function choose(p: Page) {
  await p.goto('/')
  await click(p, 'Choose my items')
  for (const n of [
    'Ribbed sweater',
    'Straight-leg jeans',
    'Pleated trousers',
    'White sneakers',
    'Chelsea boots',
    'Suede bomber',
  ])
    await click(p, n)
  await click(p, 'Build an outfit')
  await click(p, 'Plans and weather')
}
async function story(p: Page, summary: string) {
  await p.getByText('Describe your day in your own words').click()
  await p.getByLabel('Day description').fill(summary)
}
test('a short text alone fills the day, pins an item and saves manual rain with a return time', async ({
  page: p,
}) => {
  await choose(p)
  await story(
    p,
    'Not the office, a date. I want to wear jeans. Back by seven in the evening. Now +14°, later +10°, rain.',
  )
  await click(p, 'Suggest an outfit')
  await expect(p.locator('.headline h1')).toContainText('Date night')
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Straight-leg jeans')
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Chelsea boots')
  await p.reload()
  await click(p, 'Plans and weather')
  await expect(p.getByLabel('Now, °C')).toHaveValue('14')
  await expect(p.getByLabel('Later, °C')).toHaveValue('10')
  await expect(p.getByLabel('When will you be back?')).toHaveValue('19')
  await expect(p.getByLabel('Day description')).toHaveValue('')
})
fixtureTest(
  'city forecast survives conflicting weather mentioned in private text',
  async ({ page: p }) => {
    await choose(p)
    await click(p, 'City forecast')
    await p.getByLabel('Search cities').fill('Baku')
    await p
      .getByRole('button', { name: /Baku Azerbaijan/ })
      .first()
      .click()
    await expect(p.locator('.weather-summary')).toContainText('13°')
    await story(p, 'Going for a walk, +30, sunny, back at 20:00')
    await click(p, 'Fill in from description')
    await expect(p.locator('.notes-result')).toContainText('kept the city forecast')
    await click(p, 'Suggest an outfit')
    await expect(p.locator('.weather')).toContainText('13°')
    await expect(p.locator('.weather')).toContainText('Baku')
    await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Chelsea boots')
  },
)
