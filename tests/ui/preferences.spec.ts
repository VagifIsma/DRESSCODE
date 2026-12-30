import test, { expect } from '@playwright/test'

test('personal fabric and fit exclusions and a targeted diary answer survive a restart', async ({
  page: p,
}) => {
  const button = (name: string | RegExp) =>
    p.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name: string | RegExp) => button(name).click()
  await p.goto('/')
  for (const n of [
    'Choose my items',
    'Ribbed sweater',
    'Leather loafers',
    'White sneakers',
    'Pleated trousers',
    'Straight-leg jeans',
    'Build an outfit',
  ])
    await click(n)
  await click('Profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(/My style/)
  await p.getByText('Exclude fits or materials').click()
  await p.getByRole('group', { name: 'Exclude fit' }).getByRole('button', { name: 'Relaxed' }).click()
  await p.getByLabel('Materials, separated by commas').fill('Leather, wool')
  await click('Save')
  await click('Today')
  await p.reload()
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Straight-leg jeans')
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'White sneakers')
  await expect(button('Next outfit')).toHaveCount(0)
  await click("I'll wear this")
  await click('Wardrobe')
  await click('Diary')
  await click('Did you wear it?')
  await click('Yes, I wore it')
  await click('Cold')
  await click('Shoes')
  await click('Save')
  await expect(button('Edit entry')).toBeVisible()
  await p.reload()
  await click('Edit entry')
  await expect(button('Shoes')).toHaveAttribute('aria-pressed', 'true')
  await click('Comfortable')
  await expect(button('Shoes')).toHaveCount(0)
  await click('Save')
  await click('Profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(/My style/)
  await p.getByText('Exclude fits or materials').click()
  await expect(p.getByLabel('Materials, separated by commas')).toHaveValue('leather, wool')
  await click('Allow all fits and fabrics')
  await click('Save')
  await click('Today')
  await expect(button('Next outfit')).toBeVisible()
})
