import { test, expect, type Page } from '@playwright/test'
import { fixtureTest } from './fixtures'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => button(p, name).click()
async function choose(p: Page) {
  await p.goto('/')
  await click(p, 'Выбрать свои вещи')
  for (const n of [
    'Джемпер в рубчик',
    'Прямые джинсы',
    'Брюки с защипами',
    'Белые кеды',
    'Ботинки челси',
    'Замшевый бомбер',
  ])
    await click(p, n)
  await click(p, 'Собрать образ')
  await click(p, 'Планы и погода')
}
async function story(p: Page, summary: string) {
  await p.getByText('Описать день своими словами').click()
  await p.getByLabel('Описание дня').fill(summary)
}
test('a short text alone fills the day, pins an item and saves manual rain with a return time', async ({
  page: p,
}) => {
  await choose(p)
  await story(
    p,
    'Не в офис, а на свидание. Хочу в джинсах. Вернусь к семи вечера. Сейчас +14°, позже +10°, дождь.',
  )
  await click(p, 'Подобрать образ')
  await expect(p.locator('.headline h1')).toContainText('На свидание')
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Прямые джинсы')
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Ботинки челси')
  await p.reload()
  await click(p, 'Планы и погода')
  await expect(p.getByLabel('Сейчас, °C')).toHaveValue('14')
  await expect(p.getByLabel('Позже, °C')).toHaveValue('10')
  await expect(p.getByLabel('Когда вернёшься?')).toHaveValue('19')
  await expect(p.getByLabel('Описание дня')).toHaveValue('')
})
fixtureTest(
  'city forecast survives conflicting weather mentioned in private text',
  async ({ page: p }) => {
    await choose(p)
    await click(p, 'Прогноз по городу')
    await p.getByLabel('Поиск города').fill('Баку')
    await p
      .getByRole('button', { name: /Баку Азербайджан/ })
      .first()
      .click()
    await expect(p.locator('.weather-summary')).toContainText('13°')
    await story(p, 'На прогулку, +30, солнечно, вернусь в 20:00')
    await click(p, 'Заполнить по описанию')
    await expect(p.locator('.notes-result')).toContainText('сохранён прогноз по городу')
    await click(p, 'Подобрать образ')
    await expect(p.locator('.weather')).toContainText('13°')
    await expect(p.locator('.weather')).toContainText('Баку')
    await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Ботинки челси')
  },
)
