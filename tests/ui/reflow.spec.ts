import { test, expect } from '@playwright/test'

test('T15 a very long name allows reading, editing and returning from a short viewport', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 568 })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto('/')
  for (const title of [
    'Выбрать свои вещи',
    'Красное платье',
    'Белые кеды',
    'Собрать образ',
    'Гардероб',
    'Красное платье',
    'Изменить',
  ])
    await button(title).click()
  const name = 'Ш'.repeat(64)
  await p.getByLabel('Название', { exact: true }).fill(name)
  await button('Сохранить').click()
  const details = p.getByRole('dialog', { name })
  await expect(details).toBeVisible()
  for (const viewport of [
    { width: 320, height: 256 },
    { width: 568, height: 320 },
    { width: 320, height: 568 },
  ]) {
    await p.setViewportSize(viewport)
    const enlarged = viewport.height === 568
    if (enlarged)
      await p.addStyleTag({
        content:
          '.drawer-head h2 {font-size:46px!important} .drawer-body .row{font-size:30px!important}',
      })
    const heading = details.getByRole('heading', { name })
    await expect(heading).toHaveText(name)
    expect(await heading.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    const scrollArea = details.locator('.drawer-inner')
    expect(await scrollArea.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    const edit = details.getByRole('button', { name: 'Изменить', exact: true })
    await edit.scrollIntoViewIfNeeded()
    await expect(edit).toBeInViewport({ ratio: 0.8 })
    await edit.click()
    await expect(p.getByLabel('Название', { exact: true })).toHaveValue(name)
    await p.keyboard.press('Escape')
    await expect(details).toBeVisible()
  }
  await p.keyboard.press('Escape')
  await expect(button(name)).toBeVisible()
})
