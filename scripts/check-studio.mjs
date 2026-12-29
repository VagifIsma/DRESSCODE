import { chromium, firefox, webkit } from 'playwright'
import { expect } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { training } from './training.ts'
import { practicePilot, validateIssue } from './studio/data.ts'
import { fresh } from '../src/domain/model.ts'

const root = '.local/studio-qa'
await mkdir(root, { recursive: true })
const url = pathToFileURL(resolve(process.env.DRESS_STUDIO || 'delivery/DRESSCODE-studio.html')).href
const file = (name, data) => ({
  name,
  mimeType: name.endsWith('.csv') ? 'text/csv' : 'application/json',
  buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)),
})
const names = process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium]
for (const engine of names) {
  const name = engine.name()
  const browser = await engine.launch({
    executablePath: engine === webkit ? process.env.DRESS_WEBKIT : undefined,
  })
  const errors = [],
    requests = []
  const ctx = await browser.newContext({
    locale: 'en-US',
    timezoneId: 'Asia/Baku',
    viewport: { width: 1440, height: 900 },
    offline: true,
    acceptDownloads: true,
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(6500)
  const section = p.locator('section:visible')
  const btn = (label) => p.getByRole('button', { name: label, exact: true })
  const click = (label) => btn(label).click()
  const files = (label, items) =>
    section.locator('input[type=file][aria-label="' + label + '"]').setInputFiles(items)
  const text = (selector, value) => expect(section.locator(selector)).toContainText(value)
  const resize = (width, height = 900) => p.setViewportSize({ width, height })
  const capture = async (id) => {
    if (engine !== chromium) return
    await p.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images).map((i) => i.decode()))
    })
    await p.screenshot({ path: root + '/' + id + '.png', animations: 'disabled' })
  }
  const accessibility = async () => {
    if (engine !== chromium) return
    if (!(await p.evaluate(() => !!window.axe)))
      await p.evaluate(await readFile('node_modules/axe-core/axe.min.js', 'utf8'))
    const issues = await p.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    )
    assert.deepEqual(issues, [])
  }
  const widths = async (label) => {
    for (const w of [320, 390, 412, 680, 768, 860, 900, 1024, 1280, 1440]) {
      await resize(w)
      const extra = await p.evaluate(() =>
        Math.max(0, document.documentElement.scrollWidth - innerWidth),
      )
      assert.equal(extra, 0, `${name} ${label} ${w} +${extra}px`)
    }
    await accessibility()
  }
  async function save(label) {
    const [d] = await Promise.all([p.waitForEvent('download'), click(label)])
    const path = await d.path()
    assert.ok(path, await d.failure())
    const value = await readFile(path, 'utf8')
    return d.suggestedFilename().endsWith('.json') ? JSON.parse(value) : value
  }
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  try {
    await p.goto(url)
    await text('h1', 'Inventory')
    await p.evaluate(() => document.fonts.ready.then(() => true))
    await widths('home')
    await capture('studio')
    await resize(390, 844)
    await capture('studio-mobile')
    await resize(1440)
    await files('Check files', file('one.json', {}))
    await text('[role=alert]', 'Select one campaign JSON')
    await click('Open sample')
    await text('.stat:first-child dd', '31')
    await widths('shops')
    await capture('studio-shop')
    await click('Next page')
    await text('.pager', '2 / 3')
    await p.getByRole('searchbox').fill('chinos')
    await expect(p.locator('.stock li').first()).toBeVisible()
    await p.getByRole('searchbox').fill('abracadabra')
    await text('.note', 'No variants match')
    await p.getByRole('searchbox').fill('')
    await click('Record payment')
    await text('.total strong', '8 AZN')
    await click('Full refund')
    assert.equal((await save('Download summary')).charge, 0)
    await click('Reset totals')
    await section.locator('summary').click()
    const conf = await save('Campaign')
    assert.equal(conf.enabled, false)
    const csv = await save('Inventory')
    const delta = await save('Changes')
    await files('Update from CSV', file('delta.csv', delta))
    await text('.stat:first-child dd', '30')
    await section.getByLabel('Availability', { exact: true }).selectOption('Out of stock')
    await expect(p.locator('.stock li')).toHaveCount(1)
    await click('Close review')
    await click('Clear')
    const alt = (s) => s.replaceAll('preview', 'retail').replaceAll('example.org', 'test.invalid')
    const live = { ...conf, enabled: true, id: 'retail', partner: 'retail', host: 'test.invalid' }
    await files('Check files', [file('feed.csv', alt(csv)), file('campaign.json', live)])
    await text('.stat:last-child dd', '31')
    const data = training(Date.now())
    const order = (o) => ({ ...o, campaign: live.id })
    await files('Load events', [
      file('paid.json', order(data.payment)),
      file('again.json', order(data.payment)),
    ])
    await text('.total strong', '8 AZN')
    await files('Load events', file('return.json', order(data.refund)))
    await text('.total strong', '0 AZN')
    const report = await save('Download summary')
    assert.deepEqual(
      [report.campaign, report.demo, report.orders, report.returns, report.charge],
      ['retail', false, 0, 1, 0],
    )
    await click('Editorial')
    await text('h1', 'Style edition')
    await widths('editor')
    await capture('studio-editor')
    await section.getByLabel('Edition ID').fill('Invalid')
    await click('Download edition')
    await text('[role=alert]', 'Edition ID')
    await section.getByLabel('Edition ID').fill('demo-check')
    await section.getByLabel('Cities, separated by commas').fill('Baku, Ganja')
    await click('Add tip')
    await section.getByLabel('Styling rule').selectOption('pattern')
    await expect(section.locator('.plate img').first()).toBeVisible()
    await widths('second rule')
    await click('Move up')
    await expect(section.getByLabel('Selected tip')).toHaveValue('0')
    await expect(section.getByLabel('Styling rule')).toHaveValue('pattern')
    await click('Move down')
    await expect(section.getByLabel('Selected tip')).toHaveValue('1')
    const edition = validateIssue(await save('Download edition'))
    assert.deepEqual(edition.rules[0].cities, ['Baku', 'Ganja'])
    assert.equal(edition.rules[1].match, 'pattern')
    await writeFile(root + '/edition.json', JSON.stringify(edition, null, 2))
    await click('Start over')
    await click('Clear')
    await files('Open edition', file('edition.json', edition))
    await click('Open')
    await expect(section.getByLabel('Edition ID')).toHaveValue('demo-check')
    await click('Pilot')
    await text('h1', 'Repeat')
    await widths('pilot')
    await files('Load reports', file('wardrobe.json', fresh()))
    await text('[role=alert]', 'Personal wardrobe')
    await click('Open sample')
    await text('.stat:first-child dd', '2 of 30')
    await widths('pilot results')
    await capture('studio-pilot')
    await section.getByLabel('Initial enrollment').fill('4')
    await text('[role=alert]', 'whole number')
    await click('Close reports')
    await click('Clear')
    const examples = practicePilot()
    await files(
      'Load reports',
      [...examples, examples[0]].map((d, i) => file(i + '.json', d)),
    )
    await text('.stat:first-child dd', '2 of 30')
    await section.getByLabel('Initial enrollment').fill('7')
    const result = await save('Download summary')
    assert.deepEqual([result.demo, result.reports, result.eligible, result.enrolled], [false, 5, 2, 7])
    assert.ok(!JSON.stringify(result).includes(examples[0].code))
    await click('Stores')
    await text('.heading .sub', 'retail')
    await p.reload()
    await text('h1', 'Inventory')
    await click('Pilot')
    await expect(btn('Load reports')).toBeVisible()
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
    console.log(
      name,
      '· offline studio · stock, events, refunds, patterns, reimport, privacy, 10 widths, no network · OK',
    )
  } catch (e) {
    console.error(name, errors)
    await p.screenshot({ path: root + '/error-' + name + '.png' })
    throw e
  } finally {
    await ctx.close()
    await browser.close()
  }
}
