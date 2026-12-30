import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { pilotReportSchema } from '../../src/domain/pilot'
const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = (p: Page, name: string | RegExp) => button(p, name).click()
test('pilot export is voluntary, redacted and cleared on withdrawal', async ({ page: p }) => {
  await p.goto('/#profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(p, /Data and privacy/)
  const participate = p.getByRole('switch', { name: /Join the pilot/ })
  await expect(participate).toHaveAttribute('aria-checked', 'false')
  await participate.click()
  await p.getByText('How long did it take before?').click()
  await p.getByLabel('Seconds', { exact: true }).fill('78')
  await click(p, 'Add')
  await expect(p.getByText('78 s', { exact: true })).toBeVisible()
  await click(p, 'Close')
  await click(p, 'Today')
  await click(p, 'Choose my items')
  await click(p, 'Red dress')
  await click(p, 'White sneakers')
  await click(p, 'Build an outfit')
  await click(p, "I'll wear this")
  await click(p, 'Profile')
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(p, /Data and privacy/)
  const [download] = await Promise.all([p.waitForEvent('download'), click(p, 'Download pilot report')])
  const text = await readFile(await download.path(), 'utf8')
  const report = pilotReportSchema.parse(JSON.parse(text))
  expect(report.baselineSeconds).toEqual([78])
  expect(report.decisions).toEqual([{ day: 1, result: 'planned', origin: 'stylist' }])
  expect(report.activity.some((m) => m.event === 'intent_saved')).toBeTruthy()
  // The format identifier contains "dresscode", but item names must stay private.
  expect(text).not.toMatch(
    /\bdress\b|sneakers|202\d-\d\d-\d\d|latitude|height|photo|profile|items|city/i,
  )
  await participate.click()
  await expect(button(p, 'Download pilot report')).toHaveCount(0)
  await p.reload()
  await p.getByRole('button', { name: 'Settings', exact: true }).click()
  await click(p, /Data and privacy/)
  await expect(participate).toHaveAttribute('aria-checked', 'false')
})
