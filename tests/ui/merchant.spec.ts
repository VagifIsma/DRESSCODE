import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../../server/app'
import { openDb } from '../../server/db'
import { createFeeds, updateFeed } from '../../server/partner'
import { sampleStock } from '../../src/domain/market'
import { training } from '../../scripts/training'
test('Authorized partner edits a variant and previews CSV before committing', async ({ page: p }) => {
  const dir = await mkdtemp(join(tmpdir(), 'dc-store-'))
  const opts = { target: join(dir, 'data.sqlite'), noncommercial: false, origin: '', erasureLog: '' }
  let app = await createServer({ ...opts, serve: false })
  const prior = process.env.DRESSCODE_MERCHANTS
  try {
    const user = { login: randomUUID(), password: randomUUID() }
    const signup = await app.inject({
      url: '/api/register',
      method: 'POST',
      payload: user,
      headers: { 'x-dresscode': '1' },
    })
    await app.close()
    const now = Date.now(),
      { campaign, delta } = training(now)
    const db = await openDb(opts.target)
    await createFeeds(db)
    await updateFeed(db, { campaign, rows: sampleStock(now), stamp: 0, events: [] })
    await db.close()
    process.env.DRESSCODE_MERCHANTS = JSON.stringify({ [signup.json().id]: [campaign.partner] })
    app = await createServer(opts)
    const origin = await app.listen({ host: '127.0.0.1', port: 0 })
    const btn = (name: string) => p.getByRole('button', { name, exact: true }).last()
    await p.goto(origin + '/#profile')
    await btn('Sign in or create account').click()
    await p.getByLabel('Username', { exact: true }).fill(user.login)
    await p.getByLabel('Password', { exact: true }).fill(user.password)
    await btn('Sign in').click()
    await btn('Account and sign out').click()
    await p.getByText('Merchant dashboard', { exact: true }).click()
    await p.getByLabel('Filter by item, branch, size or city').fill('oxford-M')
    await p.locator('.dc-stock').first().click()
    await p.getByLabel('Units available', { exact: true }).fill('7')
    await btn('Confirm inventory').click()
    await expect(p.locator('.dc-stock').first()).toContainText('7 units')
    await p.getByText('Import inventory CSV', { exact: true }).click()
    await p
      .getByLabel('Inventory CSV')
      .setInputFiles({ name: 'stock.csv', mimeType: 'text/csv', buffer: Buffer.from(delta) })
    await btn('Validate inventory').click()
    await expect(p.getByText(/1 changed/)).toBeVisible()
    p.once('dialog', (d) => d.accept())
    await btn('Publish inventory').click()
    await p.getByLabel('Filter by item, branch, size or city').fill('chinos-S')
    await expect(p.locator('.dc-stock').first()).toContainText('Sold out')
    await expect(
      p.locator('.dc-merchant').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).resolves.toBeTruthy()
  } finally {
    if (prior === undefined) delete process.env.DRESSCODE_MERCHANTS
    else process.env.DRESSCODE_MERCHANTS = prior
    await app.close()
    await rm(dir, { recursive: true, force: true })
  }
})
