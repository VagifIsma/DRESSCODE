import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from '../server/app'

test('photo consent, search, story expiry, follower privacy and mutual photo messages', async (t) => {
  const app = await createServer({ target: ':memory:', serve: false, erasureLog: '' })
  t.after(() => app.close())
  async function member() {
    const reg = await app.inject({
      url: '/api/register',
      method: 'POST',
      headers: { 'x-dresscode': '1' },
      payload: { login: randomUUID(), password: randomUUID() },
    })
    assert.equal(reg.statusCode, 200)
    const headers = {
      'x-dresscode': '1',
      'x-wardrobe': reg.json().id,
      cookie: 'dc_session=' + reg.cookies[0].value,
    }
    const get = (route: string) => app.inject({ url: '/api/' + route, headers })
    const post = (route: string, payload: object) =>
      app.inject({ url: '/api/' + route, headers, method: 'POST', payload })
    const alias = (await get('network')).json().alias
    return { get, post, alias }
  }
  const a = await member(),
    b = await member()
  const photo =
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAADAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q=='
  const data = {
    photo,
    kind: 'story',
    style: 'Streetwear',
    city: 'Baku',
    brand: 'Demo',
    country: 'Azerbaijan',
  }
  assert.equal((await a.post('moments', data)).statusCode, 400)
  const story = await a.post('moments', { ...data, consent: true })
  assert.equal(story.statusCode, 200, story.body)
  const id = story.json().id
  assert.equal((await b.get('moments?q=baku')).json()[0].id, id)
  assert.equal((await b.get('moments/' + id)).json().photo, photo)
  assert.equal((await b.get('stylist/' + a.alias)).statusCode, 200)
  await a.post('network', { kind: 'privacy', on: true })
  assert.equal((await b.get('moments/' + id)).statusCode, 404)
  const dm = { kind: 'direct', photo, alias: b.alias, consent: true }
  assert.equal((await a.post('moments', dm)).statusCode, 403)
  await a.post('network', { kind: 'privacy', on: false })
  await a.post('network', { kind: 'request', alias: b.alias, on: true })
  await b.post('network', { kind: 'request', alias: a.alias, on: true })
  const sent = await a.post('moments', dm)
  assert.equal(sent.statusCode, 200, sent.body)
  const url = 'moments/' + sent.json().id
  assert.equal((await b.get(url)).statusCode, 404)
  assert.equal((await b.get(url + '?direct=' + a.alias)).json().photo, photo)
  await a.post('network', { kind: 'request', alias: b.alias, on: false })
  assert.equal((await b.get(url + '?direct=' + a.alias)).statusCode, 403)
  const future = Date.now() + 86401000
  t.mock.method(Date, 'now', () => future)
  assert.equal((await b.get('moments/' + id)).statusCode, 404)
})
