import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = async (p: Page, name: string) => button(p, name).click()
async function choose(
  p: Page,
  items = ['Джемпер в рубчик', 'Брюки с защипами', 'Кожаные лоферы', 'Белые кеды'],
) {
  await p.goto('/')
  await click(p, 'Выбрать свои вещи')
  for (const name of items) await click(p, name)
  await click(p, 'Собрать образ')
  await expect(p.getByText('Из гардероба', { exact: true })).toBeVisible()
}
test('guest path, one-tap replacement, reload, intent and actual wear', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await choose(p)
  const old = await p.locator('.cutout.shoes').getAttribute('title')
  await click(p, 'Заменить вещь')
  await p.locator('.product-row').filter({ hasText: old! }).click()
  const replacement = old === 'Кожаные лоферы' ? 'Белые кеды' : 'Кожаные лоферы'
  await click(p, replacement)
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', replacement)
  await click(p, 'Сохранить образ')
  await click(p, 'Надену')
  await p.reload()
  await expect(p.locator('.cutout.shoes')).toHaveAttribute('title', replacement)
  await click(p, 'Образы')
  await click(p, 'Удалось надеть?')
  await click(p, 'Да, носил')
  await click(p, 'Сохранить')
  await expect(p.getByText('Дней с отметкой о носке — 1')).toBeVisible()
  await click(p, 'Избранное · 1')
  await expect(p.locator('.look-card')).toHaveCount(1)
  await click(p, 'Гардероб')
  await expect(p.locator('.closet-grid .mini')).toHaveCount(4)
  expect(errors).toEqual([])
})
test('one dress + shoes; laundry; rain gap, manual weather survives a refresh', async ({ page: p }) => {
  await choose(p, ['Платье с запахом', 'Туфли с ремешком'])
  await expect(button(p, 'Следующий образ')).toHaveCount(0)
  await p.getByRole('button', { name: /Погода и планы на день/ }).click()
  await click(p, 'Дождь')
  await click(p, 'Подобрать образ')
  await expect(p.getByText(/Нет доступной обуви/)).toBeVisible()
  await click(p, 'Изменить условия')
  await click(p, 'Ясно')
  await click(p, 'Подобрать образ')
  await click(p, 'Гардероб')
  await click(p, 'Туфли с ремешком')
  await click(p, 'В стирку')
  await click(p, 'Сегодня')
  await expect(p.getByText(/Добавь подходящую обувь/)).toBeVisible()
  await click(p, 'Гардероб')
  await click(p, 'В стирке · 1')
  await click(p, 'Вернуть все из стирки')
  await click(p, 'Сегодня')
  await p.reload()
  await expect(button(p, 'Надену')).toBeVisible()
})
test('account registration, two sessions, deletion and guest isolation', async ({
  page: p,
  browser,
  baseURL,
}) => {
  const username = 'tester-' + randomUUID().slice(0, 7),
    password = randomUUID()
  const second = await browser.newPage({ baseURL })
  await choose(p)
  await click(p, 'Профиль')
  await click(p, 'Войти или создать аккаунт')
  await click(p, 'Регистрация')
  await p.getByLabel('Логин', { exact: true }).fill(username)
  await p.getByLabel('Пароль', { exact: true }).fill(password)
  await p.getByRole('switch', { name: /Перенести гостевой/ }).click()
  const saved = p.waitForResponse(
    (res) => res.url().endsWith('/api/vault') && res.request().method() === 'PUT',
  )
  await click(p, 'Создать аккаунт')
  expect((await saved).ok()).toBeTruthy()
  await second.goto('/#profile')
  await click(second, 'Войти или создать аккаунт')
  await second.getByLabel('Логин', { exact: true }).fill(username)
  await second.getByLabel('Пароль', { exact: true }).fill(password)
  await button(second, 'Войти').last().click()
  await expect(second.getByRole('heading', { name: username })).toBeVisible()
  await click(second, 'Гардероб')
  await expect(second.locator('.closet-grid .mini')).toHaveCount(4)
  await click(second, 'Профиль')
  await click(second, 'Аккаунт и выход')
  await click(second, 'Выйти из аккаунта')
  await click(second, 'Выйти')
  await click(second, 'Гардероб')
  await expect(button(second, 'Открыть каталог')).toBeVisible()
  await second.close()
  await click(p, 'Аккаунт и выход')
  await click(p, 'Удалить аккаунт')
  await p.getByLabel('Пароль для подтверждения').fill(password)
  await click(p, 'Удалить навсегда')
  await click(p, 'Удалить')
  await expect(button(p, 'Войти или создать аккаунт')).toBeVisible()
})
test('no sideways scrolling, readable headlines on different viewport widths', async ({ page: p }) => {
  await p.goto('/')
  for (const width of [320, 375, 390, 560, 768, 1024, 1440, 1920]) {
    await p.setViewportSize({ width, height: width < 600 ? 720 : 900 })
    await expect(button(p, 'Выбрать свои вещи')).toBeVisible()
    expect(await p.evaluate(() => document.body.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    expect(
      await p.locator('.idea-heading h1').evaluate((n) => n.scrollWidth - n.clientWidth),
    ).toBeLessThanOrEqual(1)
  }
})
test('keyboard and automated accessibility on the main screen, picker and profile', async ({
  page: p,
}) => {
  await p.goto('/')
  await button(p, 'Выбрать свои вещи').focus()
  await p.keyboard.press('Enter')
  await expect(p.getByRole('dialog')).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await expect(button(p, 'Выбрать свои вещи')).toBeFocused()
  for (const action of ['', 'Выбрать свои вещи', 'Профиль']) {
    if (action) await click(p, action)
    await p.waitForTimeout(450)
    const results = await new AxeBuilder({ page: p })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect.soft(results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
    if (action === 'Выбрать свои вещи') await p.keyboard.press('Escape')
  }
})
test('AI photo import: isolated worker processes a catalog photo with manual correction', async ({
  page: p,
}) => {
  test.setTimeout(150000)
  await p.goto('/')
  await click(p, 'Добавить по фото')
  await p
    .locator('input[aria-label="Фотографии вещей"]')
    .setInputFiles(['public/wardrobe/oxford.webp', 'public/wardrobe/loafers.webp'])
  await expect(p.locator('.draft-link')).toHaveCount(2, { timeout: 110000 })
  await expect(p.locator('.draft-link').first()).toContainText('Рубашка')
  await expect(p.locator('.draft-link').last()).toContainText('Обувь')
  await p.locator('.draft-link').first().click()
  await p.getByLabel('Название', { exact: true }).fill('Любимая рубашка')
  await click(p, 'Подтвердить вещь')
  await p.locator('.draft-link').last().click()
  await click(p, 'Подтвердить вещь')
  await click(p, 'В гардероб · 2 вещи')
  await expect(button(p, 'Любимая рубашка')).toBeVisible()
  await p.reload()
  await expect(button(p, 'Любимая рубашка')).toBeVisible()
})
test('offline reopening uses cached app and local closet', async ({ page: p, context }) => {
  await choose(p)
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await expect(button(p, 'Надену')).toBeVisible()
  await context.setOffline(true)
  await p.reload()
  await expect(button(p, 'Надену')).toBeVisible()
  await expect(p.getByText(/Без сети/)).toBeVisible()
  await expect(p.locator('.cutout').first().locator('img')).toHaveJSProperty('complete', true)
  await context.setOffline(false)
})
