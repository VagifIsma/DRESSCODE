// Run from the project root after npm run build with Playwright Chromium installed.
// node --import tsx tests/acceptance/intent.mjs
// Uses a temporary server and a new browser context for every scenario.
import { sampleStock } from '../../src/domain/market.ts'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from '../../server/app.ts'

const folder = '.local/intent-check'
await mkdir(folder, { recursive: true })
const app = await createServer({
  target: ':memory:',
  noncommercial: false,
  editorialDir: folder + '/editions',
})
const cases = []
const weatherCloset = [
  'Белая футболка',
  'Прямые джинсы',
  'Кроссовки',
  'Пальто из шерсти',
  'Стёганый пуховик',
  'Тёмная водолазка',
  'Кожаные сандалии',
]
const base = [
  'Джемпер в рубчик',
  'Прямые джинсы',
  'Брюки с защипами',
  'Белые кеды',
  'Ботинки челси',
  'Замшевый бомбер',
  'Рубашка в полоску',
  'Кожаные лоферы',
  'Пальто из шерсти',
]
let browser
try {
  const url = await app.listen({ host: '127.0.0.1', port: 0 })
  browser = await chromium.launch()
  async function scenario(name, items, run) {
    const p = await browser.newPage({
      locale: 'ru-RU',
      timezoneId: 'Asia/Baku',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block',
    })
    p.setDefaultTimeout(6500)
    const click = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).click()
    const label = (name) => p.getByLabel(name, { exact: true })
    const snapshot = async (id) =>
      p.screenshot({ path: folder + '/' + id + '.png', animations: 'disabled' })
    async function ask(text, id) {
      await click('Планы и погода')
      await p.getByText('Описать день своими словами').click()
      await label('Описание дня').fill(text)
      await click('Подобрать образ')
      await p.getByRole('button', { name: 'Планы и погода', exact: true }).waitFor()
      await snapshot(id)
      return {
        text,
        weather: await p.locator('.weather').innerText(),
        items: await p.locator('.cutout').evaluateAll((nodes) => nodes.map((n) => n.title)),
      }
    }
    function verify(id, expected, actual, passed) {
      cases.push({ name, id, expected, actual, passed })
      console.log(passed ? 'OK' : 'FAIL', id, JSON.stringify(actual))
    }
    try {
      await p.goto(url)
      await click('Выбрать свои вещи')
      for (const item of items) await click(item)
      await click('Собрать образ')
      await p.getByText('Из гардероба', { exact: true }).waitFor()
      await run({ ask, click, verify, p, snapshot, label })
    } catch (error) {
      cases.push({ name, error: error.message, passed: false })
      console.error(name, error.message)
      await snapshot('error-' + cases.length)
    } finally {
      await p.context().close()
    }
  }
  for (const [id, temp] of [
    ['cold-words', 'минус пять'],
    ['cold-digits', '-5'],
  ]) {
    await scenario('Собеседование зимой', weatherCloset, async ({ ask, verify }) => {
      const result = await ask(
        'Иду на собеседование, на улице ' + temp + ', пешком 20 минут. Что сегодня надеть?',
        id,
      )
      verify(
        id,
        '−5 °C, тёплый верх, закрытая обувь',
        result,
        /[-−]5°/.test(result.weather) &&
          result.items.some((n) => /пуховик|пальто/i.test(n)) &&
          !result.items.includes('Кожаные сандалии'),
      )
    })
  }
  await scenario(
    'Короткий выход в холод',
    [...weatherCloset, 'Ботинки челси'],
    async ({ ask, verify }) => {
      const result = await ask(
        'На прогулку, на улице 10 минут. Сейчас +6, позже +5, облачно.',
        'cold-brief',
      )
      verify(
        'cold-brief',
        'При +5 °C есть закрытая обувь, открытые сандалии не должны быть первым выбором',
        result,
        result.items.some((n) => /ботинки|кроссовки/i.test(n)) &&
          !result.items.includes('Кожаные сандалии'),
      )
    },
  )
  await scenario('Новые условия', weatherCloset, async ({ ask, click, verify, label }) => {
    await ask('Иду на собеседование, на улице -5, пешком 20 минут', 'before-hot')
    const result = await ask('Иду с друзьями гулять, на улице +29, хочу лёгкую одежду', 'after-hot')
    await click('Планы и погода')
    const later = await label('Позже, °C').inputValue()
    verify(
      'after-hot',
      'При новом запросе старое автоматически подставленное значение −5 не учитывается',
      { ...result, later },
      Number(later) !== -5 && !result.items.includes('Стёганый пуховик'),
    )
  })
  for (const [id, question, excluded] of [
    ['no-jeans', 'На каждый день, без джинсов и без кед. +18, сухо.', ['Прямые джинсы', 'Белые кеды']],
    [
      'no-shirt',
      'В офис, без рубашки и без лоферов. На такси. +19, ясно.',
      ['Рубашка в полоску', 'Кожаные лоферы'],
    ],
    [
      'no-trousers',
      'На свидание. Не хочу надевать брюки и лоферы. На улице +19, сухо.',
      ['Брюки с защипами', 'Кожаные лоферы'],
    ],
  ]) {
    await scenario('Явное исключение', base, async ({ ask, verify }) => {
      const result = await ask(question, id)
      verify(
        id,
        'Выбрать альтернативу без вещей из запроса',
        result,
        result.items.length > 0 && !result.items.some((n) => excluded.includes(n)),
      )
    })
  }
  await scenario(
    'Мой размер',
    ['Джемпер в рубчик', 'Прямые джинсы', 'Кожаные лоферы', 'Рубашка в полоску'],
    async ({ click, verify, label, p, snapshot }) => {
      await click('Профиль')
      await click(/Размеры и мерки/)
      await label('Одежда').fill('M')
      await label('Обувь').fill('EU 42')
      await click('Сохранить')
      await click('Образы')
      await click('Чем дополнить?')
      await p.route('**/api/stock', (route) =>
        route.fulfill({
          json: {
            rows: sampleStock(Date.now()).map((row) =>
              ['boots', 'sneakers'].includes(row.asset) ? { ...row, sizeSystem: 'EU' } : row,
            ),
          },
        }),
      )
      await click('Магазины рядом')
      await click('Мой размер · M')
      await click('Обувь')
      const size = label('Размер')
      const stayed = await size.inputValue()
      verify('switch-category', 'Размер одежды не фильтрует обувь', stayed, stayed !== 'M')
      await click('Мой размер · EU 42')
      await click('Найти в магазинах')
      await snapshot('shoe-eu')
      const offer = async () => p.locator('.sponsor').isVisible()
      const eu = await offer()
      await size.fill('42')
      await snapshot('shoe-number')
      const number = await offer()
      verify('shoe-number', 'В учебном магазине есть предложение 42', number, number)
      verify(
        'shoe-eu',
        'При одинаковой системе размеров кнопка EU 42 находит ту же обувь, что и 42',
        { eu, number },
        number && eu,
      )
    },
  )
} finally {
  await browser?.close()
  await app.close()
  await writeFile(folder + '/results.json', JSON.stringify(cases, null, 2) + '\n')
  console.log(cases.filter((c) => c.passed).length, '/', cases.length, 'passed')
  if (cases.some((c) => !c.passed)) process.exitCode = 1
}
