import test, { expect } from '@playwright/test'

test('personal fabric and fit exclusions and a targeted diary answer survive a restart', async ({
  page: p,
}) => {
  const button = (name: string | RegExp) =>
    p.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name: string | RegExp) => button(name).click()
  await p.goto('/')
  for (const n of [
    'Выбрать свои вещи',
    'Джемпер в рубчик',
    'Кожаные лоферы',
    'Белые кеды',
    'Брюки с защипами',
    'Прямые джинсы',
    'Собрать образ',
  ])
    await click(n)
  await click('Профиль')
  await click(/Мой стиль/)
  await p.getByText('Исключить посадку или материал').click()
  await p
    .getByRole('group', { name: 'Исключить посадку' })
    .getByRole('button', { name: 'Свободная' })
    .click()
  await p.getByLabel('Материалы через запятую').fill('Кожа, шерсть')
  await click('Сохранить')
  await click('Сегодня')
  await p.reload()
  await expect(p.locator('.cutout.bottom')).toHaveAttribute('title', 'Прямые джинсы')
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', 'Белые кеды')
  await expect(button('Следующий образ')).toHaveCount(0)
  await click('Надену')
  await click('Образы')
  await click('Удалось надеть?')
  await click('Да, носил')
  await click('Холодно')
  await click('Обувь')
  await click('Сохранить')
  await expect(button('Изменить отметку')).toBeVisible()
  await p.reload()
  await click('Изменить отметку')
  await expect(button('Обувь')).toHaveAttribute('aria-pressed', 'true')
  await click('Комфортно')
  await expect(button('Обувь')).toHaveCount(0)
  await click('Сохранить')
  await click('Профиль')
  await click(/Мой стиль/)
  await p.getByText('Исключить посадку или материал').click()
  await expect(p.getByLabel('Материалы через запятую')).toHaveValue('кожа, шерсть')
  await click('Вернуть все посадки и ткани')
  await click('Сохранить')
  await click('Сегодня')
  await expect(button('Следующий образ')).toBeVisible()
})
