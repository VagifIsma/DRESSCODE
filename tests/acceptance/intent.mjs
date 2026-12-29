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
  'White T-shirt',
  'Straight-leg jeans',
  'Running shoes',
  'Wool coat',
  'Quilted puffer',
  'Dark turtleneck',
  'Leather sandals',
]
const base = [
  'Ribbed sweater',
  'Straight-leg jeans',
  'Pleated trousers',
  'White sneakers',
  'Chelsea boots',
  'Suede bomber',
  'Striped shirt',
  'Leather loafers',
  'Wool coat',
]
let browser
try {
  const url = await app.listen({ host: '127.0.0.1', port: 0 })
  browser = await chromium.launch()
  async function scenario(name, items, run) {
    const p = await browser.newPage({
      locale: 'en-US',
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
      await click('Plans and weather')
      await p.getByText('Describe your day in your own words').click()
      await label('Day description').fill(text)
      await click('Suggest an outfit')
      await p.getByRole('button', { name: 'Plans and weather', exact: true }).waitFor()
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
      await click('Choose my items')
      for (const item of items) await click(item)
      await click('Build an outfit')
      await p.getByText('From your wardrobe', { exact: true }).waitFor()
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
    ['cold-words', 'minus five'],
    ['cold-digits', '-5'],
  ]) {
    await scenario('Winter interview', weatherCloset, async ({ ask, verify }) => {
      const result = await ask(
        'Going to an interview, it’s ' +
          temp +
          ' outside and I’ll walk for 20 minutes. What should I wear today?',
        id,
      )
      verify(
        id,
        '−5 °C, warm outerwear and closed-toe shoes',
        result,
        /[-−]5°/.test(result.weather) &&
          result.items.some((n) => /puffer|coat/i.test(n)) &&
          !result.items.includes('Leather sandals'),
      )
    })
  }
  await scenario(
    'Brief outing in cold weather',
    [...weatherCloset, 'Chelsea boots'],
    async ({ ask, verify }) => {
      const result = await ask(
        'Going for a walk, 10 minutes outside. Now +6, later +5, cloudy.',
        'cold-brief',
      )
      verify(
        'cold-brief',
        'At +5 °C, closed-toe shoes should take priority over sandals if available',
        result,
        result.items.some((n) => /boots|running shoes/i.test(n)) &&
          !result.items.includes('Leather sandals'),
      )
    },
  )
  await scenario('Change of plans', weatherCloset, async ({ ask, click, verify, label }) => {
    await ask('Going to an interview, it’s -5 outside and I’ll walk for 20 minutes', 'before-hot')
    const result = await ask(
      'Going for a walk with friends, it’s +29 outside and I want light clothing',
      'after-hot',
    )
    await click('Plans and weather')
    const later = await label('Later, °C').inputValue()
    verify(
      'after-hot',
      'A new request ignores the previous automatically filled value of −5',
      { ...result, later },
      Number(later) !== -5 && !result.items.includes('Quilted puffer'),
    )
  })
  for (const [id, question, excluded] of [
    [
      'no-jeans',
      'Everyday, no jeans and no sneakers. +18, dry.',
      ['Straight-leg jeans', 'White sneakers'],
    ],
    [
      'no-shirt',
      'To the office, no shirt and no loafers. Taking a taxi. +19, clear.',
      ['Striped shirt', 'Leather loafers'],
    ],
    [
      'no-trousers',
      'Going on a date. I don’t want to wear trousers or loafers. It’s +19 outside, dry.',
      ['Pleated trousers', 'Leather loafers'],
    ],
  ]) {
    await scenario('Explicit exclusions', base, async ({ ask, verify }) => {
      const result = await ask(question, id)
      verify(
        id,
        'Choose an alternative without the excluded items',
        result,
        result.items.length > 0 && !result.items.some((n) => excluded.includes(n)),
      )
    })
  }
  await scenario(
    'My size',
    ['Ribbed sweater', 'Straight-leg jeans', 'Leather loafers', 'Striped shirt'],
    async ({ click, verify, label, p, snapshot }) => {
      await click('Profile')
      await click(/Sizes and measurements/)
      await label('Clothing').fill('M')
      await label('Shoes').fill('EU 42')
      await click('Save')
      await click('Outfits')
      await click('What’s missing?')
      await p.route('**/api/stock', (route) =>
        route.fulfill({
          json: {
            rows: sampleStock(Date.now()).map((row) =>
              ['boots', 'sneakers'].includes(row.asset) ? { ...row, sizeSystem: 'EU' } : row,
            ),
          },
        }),
      )
      await click('Nearby stores')
      await click('My size · M')
      await click('Shoes')
      const size = label('Size')
      const stayed = await size.inputValue()
      verify('switch-category', 'Clothing size does not filter shoes', stayed, stayed !== 'M')
      await click('My size · EU 42')
      await click('Find in stores')
      await snapshot('shoe-eu')
      const offer = async () => p.locator('.sponsor').isVisible()
      const eu = await offer()
      await size.fill('42')
      await snapshot('shoe-number')
      const number = await offer()
      verify('shoe-number', 'The sample store offers size 42', number, number)
      verify(
        'shoe-eu',
        'Within the same sizing system, EU 42 finds the same shoes as 42',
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
