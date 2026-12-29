import { chromium } from '@playwright/test'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const url = process.env.DRESS_DEMO_URL
const server = url
  ? undefined
  : await preview({
      configFile: 'demo/vite.config.ts',
      preview: { host: '127.0.0.1', port: 4375, strictPort: true },
    })
const browser = await chromium.launch({ channel: process.env.DRESS_BROWSER || undefined })
try {
  await mkdir('.local/tour', { recursive: true })
  for (const width of [1080, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 790 }, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    await page.goto(url || server.resolvedUrls.local[0])
    await page.getByRole('heading', { level: 1 }).waitFor()
    await page.evaluate(() => document.fonts.ready)
    async function capture(n) {
      await page.evaluate(async () => await Promise.all([...document.images].map((i) => i.decode())))
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(overflow <= 1, 'Too wide on ' + width + ' / scene ' + n)
      if (!url)
        await page.screenshot({ path: '.local/tour/' + width + '-' + n + '.png', fullPage: width < 600 })
    }
    await capture(1)
    await page.getByLabel('Occasion').selectOption('walk')
    await click('Rain')
    await capture(2)
    await click('Visual search')
    await page.locator('.match-grid button').first().waitFor()
    await capture(3)
    const first = await page.locator('.match-grid button').first().textContent()
    await page.locator('.match-grid button').first().click()
    await page.waitForFunction((before) => {
      const next = document.querySelector('.match-grid button')?.textContent
      return next && next !== before
    }, first)
    await capture(4)
    await click('Store dashboard')
    await capture(5)
    await page.getByRole('slider').fill('34')
    await click('Pause campaign')
    await page.getByText('Paused', { exact: true }).waitFor()
    await capture(6)
    await click('Resume campaign')
    await click('Reset demo')
    assert.equal(await page.getByLabel('Occasion').inputValue(), 'office')
    assert.deepEqual(errors, [])
    console.log(width, 'planner, vector results, inventory edits, pause and reset verified')
    await page.close()
  }
} finally {
  await browser.close()
  await server?.close()
}
