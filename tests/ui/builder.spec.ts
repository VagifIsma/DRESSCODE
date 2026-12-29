import { test, expect, type Page } from '@playwright/test'
import { fixtureTest } from './fixtures'
const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click()
async function prime(p: Page) {
  await p.goto('/')
  await click(p, 'Выбрать свои вещи')
  for (const i of [
    'Джемпер в рубчик',
    'Брюки с защипами',
    'Белые кеды',
    'Кожаные лоферы',
    'Прямые джинсы',
    'Ботинки челси',
  ])
    await click(p, i)
  await click(p, 'Собрать образ')
  await expect(button(p, 'Надену')).toBeVisible()
}

test('manual builder keeps the selected garment, completes a look and saves a named favorite', async ({
  page: p,
}) => {
  await prime(p)
  await click(p, 'Образы')
  await click(p, 'Собрать образ')
  await click(p, 'Прямые джинсы')
  await click(p, 'Дополнить')
  await expect(p.getByRole('group', { name: /Состав образа.*Прямые джинсы/ })).toBeVisible()
  await click(p, 'Кожаные лоферы')
  if (!(await button(p, 'Сохранить').isEnabled())) await click(p, 'Кожаные лоферы')
  await p.getByLabel('Название образа').fill('В выходной')
  await click(p, 'Сохранить')
  await expect(p.getByRole('heading', { name: 'В выходной' })).toBeVisible()
  await p.reload()
  await p.locator('.look-open').click()
  await click(p, 'Выбрать на сегодня')
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Кожаные лоферы')
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Прямые джинсы')
})
test('natural description and a negative temperature are visible and correctable', async ({
  page: p,
}) => {
  await prime(p)
  await click(p, 'Планы и погода')
  await p.getByText('Описать день своими словами').click()
  await p.getByLabel('Описание дня').fill('Утром в офис, вечером на ужин, хочу в этих джинсах')
  await click(p, 'Заполнить по описанию')
  await expect(button(p, /Прямые джинсы Открепить/)).toBeVisible()
  await p.getByLabel('Сейчас, °C').fill('-2')
  await p.getByLabel('Позже, °C').fill('-3')
  await click(p, 'Подобрать образ')
  await expect(p.locator('.headline h1')).toContainText('В офис и на ужин')
  await expect(p.locator('.weather')).toContainText('-2°')
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Прямые джинсы')
})
fixtureTest(
  'a city is searched locally and the hourly weather influences shoes',
  async ({ page: p }) => {
    await prime(p)
    await p.locator('.weather').click()
    await click(p, 'Прогноз по городу')
    await p.getByLabel('Поиск города').fill('Баку')
    await button(p, /Баку Азербайджан/)
      .first()
      .click()
    await expect(p.locator('.weather-summary')).toContainText('13°')
    await click(p, 'Подобрать образ')
    await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Ботинки челси')
    await p.reload()
    await expect(p.locator('.weather')).toContainText('Баку')
  },
)
