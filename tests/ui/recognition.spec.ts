import { expect, test } from '@playwright/test'

test('T08 quick photo correction preserves color and keeps two loafers as one pair', async ({
  page: p,
}) => {
  test.setTimeout(125000)
  await p.goto('/')
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await button('Добавить по фото').click()
  await p
    .getByLabel('Фотографии вещей', { exact: true })
    .setInputFiles(['public/wardrobe/trousers.webp', 'public/wardrobe/loafers.webp'])
  await expect(p.locator('.draft-link')).toHaveCount(2, { timeout: 85000 })
  await expect(p.getByRole('button', { name: /Разделить на/ })).toHaveCount(0)
  const first = p.locator('.queue-entry').first()
  await expect(first.getByRole('button', { name: 'Выбрать снимок 1' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await first.getByRole('button', { name: 'Брюки с защипами', exact: true }).click()
  await expect(first.locator('.draft-link')).toContainText('Графитовый')
  await expect(first.getByText('Уточни, что на фото.')).toHaveCount(0)
  await expect(button('Выбрать снимок 1')).toHaveAttribute('aria-pressed', 'true')
  await expect(p.locator('.draft-link').last()).toContainText('Лоферы')
  await button('В гардероб · 2 вещи').click()
  await expect(p.locator('.closet-grid .mini')).toHaveCount(2)
  await expect(button('Брюки с защипами')).toBeVisible()
  await expect(button('Лоферы')).toBeVisible()
})
