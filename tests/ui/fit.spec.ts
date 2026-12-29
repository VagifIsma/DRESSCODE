import test, { expect, type Page } from '@playwright/test'
import sharp from 'sharp'

const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click()
async function openFit(p: Page) {
  await p.goto('/#profile')
  await click(p, /Размеры и мерки/)
}

test('size guide accepts retailer ranges, flags split sizes and persists only on confirmation', async ({
  page: p,
}) => {
  await openFit(p)
  await p.getByLabel('Грудь', { exact: true }).fill('93')
  await p.getByLabel('Талия', { exact: true }).fill('78')
  await click(p, 'Сверить с таблицей марки')
  await click(p, 'Приталенный верх')
  await p.getByText('Вставить сразу несколько строк').click()
  await p.getByLabel('Таблица размеров').fill('M 88–94 72-76\nL 94–98 76–80')
  await click(p, 'Заполнить строки')
  await click(p, 'Проверить по таблице')
  await expect(p.getByRole('status')).toContainText('Общего размера по этим меркам нет')
  await p.getByRole('dialog', { name: 'Сверить размер' }).getByLabel('Талия', { exact: true }).fill('75')
  await click(p, 'Проверить по таблице')
  await expect(p.getByRole('status')).toContainText('Для примерки — M')
  await click(p, 'Выбрать M')
  await expect(p.getByLabel('Талия', { exact: true })).toHaveValue('78')
  await click(p, 'Сохранить')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await p.reload()
  await click(p, /Размеры и мерки/)
  await expect(p.getByLabel('Одежда', { exact: true })).toHaveValue('M')
})

function fixture(half: number) {
  // Geometric mannequin for the device-local pipeline. No personal photos.
  const marker = 240
  const svg =
    '<svg width="480" height="800" xmlns="http://www.w3.org/2000/svg"><rect width="480" height="800" fill="white"/><g fill="#31262d"><ellipse cx="240" cy="91" rx="35" ry="45"/><rect x="220" y="118" width="40" height="48"/><rect x="' +
    (marker - half) +
    '" y="143" width="' +
    half * 2 +
    '" height="330" rx="23"/><rect x="198" y="431" width="40" height="317" rx="11"/><rect x="242" y="431" width="40" height="317" rx="11"/></g></svg>'
  return sharp(Buffer.from(svg)).png().toBuffer()
}
test('private two-view scan requires consent, processes only locally, discards on cancel', async ({
  page: p,
}) => {
  const requests: string[] = []
  p.on('request', (r) => {
    if (r.method() !== 'GET') requests.push(r.method() + ' ' + r.url())
  })
  await openFit(p)
  await click(p, /Мерки по двум фото/)
  const file = p.getByLabel('Снимок в полный рост')
  await expect(file).toHaveCount(0)
  await p.getByRole('switch', { name: /Мне есть 18 лет/ }).click()
  await p.getByLabel('Измеренный рост, см').fill('174')
  for (const [name, width] of [
    ['Спереди', 72],
    ['Сбоку', 48],
  ] as const) {
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click(p, name)])
    await chooser.setFiles({ name: name + '.png', mimeType: 'image/png', buffer: await fixture(width) })
    await expect(button(p, 'Удалить снимок ' + name.toLowerCase())).toBeVisible({ timeout: 35000 })
  }
  await expect(p.locator('.scan-values b')).toHaveCount(3)
  await expect(button(p, 'Перенести в форму')).toBeDisabled()
  await p.getByRole('switch', { name: /сверил границы/ }).click()
  await click(p, 'Перенести в форму')
  await expect(p.getByLabel('Рост', { exact: true })).toHaveValue('174')
  await click(p, 'Закрыть')
  await p.reload()
  await click(p, /Размеры и мерки/)
  await expect(p.getByLabel('Грудь', { exact: true })).toHaveValue('')
  expect(requests).toEqual([])
})
