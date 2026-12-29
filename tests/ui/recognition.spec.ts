import { expect, test } from '@playwright/test'

test('T08 quick photo correction preserves color and keeps two loafers as one pair', async ({
  page: p,
}) => {
  test.setTimeout(125000)
  await p.goto('/')
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await button('Add from photo').click()
  await p
    .getByLabel('Item photos', { exact: true })
    .setInputFiles(['public/wardrobe/trousers.webp', 'public/wardrobe/loafers.webp'])
  await expect(p.locator('.draft-link')).toHaveCount(2, { timeout: 85000 })
  await expect(p.getByRole('button', { name: /Split into/ })).toHaveCount(0)
  const first = p.locator('.queue-entry').first()
  await expect(first.getByRole('button', { name: 'Select photo 1' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await first.getByRole('button', { name: 'Pleated trousers', exact: true }).click()
  await expect(first.locator('.draft-link')).toContainText('Charcoal')
  await expect(first.getByText('What’s in the photo?')).toHaveCount(0)
  await expect(button('Select photo 1')).toHaveAttribute('aria-pressed', 'true')
  await expect(p.locator('.draft-link').last()).toContainText('Loafers')
  await button('Add to wardrobe · 2 items').click()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(2)
  await expect(button('Pleated trousers')).toBeVisible()
  await expect(button('Loafers')).toBeVisible()
})
