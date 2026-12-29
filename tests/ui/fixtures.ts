import { test } from '@playwright/test'
import { createServer } from '../../server/app'
import { localDate, plusDay } from '../../src/domain/model'
import { baseEdition } from '../../src/domain/trends'
import { sampleStock } from '../../src/domain/market'

// Give each network scenario a real origin, also visible to a service worker.
// No fixture is exported from the production server or inserted in its database.
export const fixtureTest = test.extend({
  baseURL: async ({ browserName }, runWithURL) => {
    const app = await createServer({
      target: ':memory:',
      noncommercial: false,
      key: '',
      origin: '',
      erasureLog: '',
    })
    const date = localDate(new Date(), 'Asia/Baku')
    const issue = {
      version: 'testing-' + browserName,
      issued: date,
      rules: [{ ...baseEdition.rules[0], id: 'qa', title: 'Тестовый приём', start: date, end: date }],
    }
    app.addHook('preHandler', async (req, reply) => {
      if (req.url === '/api/stock')
        return reply.send({
          rows: sampleStock(Date.now()).filter((r) => r.asset === 'chinos' || r.asset === 'oxford'),
        })
      if (req.url === '/api/edition') return reply.send(issue)
      if (req.url.startsWith('/api/weather?'))
        return reply.send({
          hourly: {
            time: Array.from(
              { length: 48 },
              (_, i) =>
                plusDay(date, Math.floor(i / 24)) + 'T' + String(i % 24).padStart(2, '0') + ':00',
            ),
            apparent_temperature: Array(48).fill(13),
            weather_code: Array(48).fill(61),
            wind_speed_10m: Array(48).fill(4),
            precipitation_probability: Array(48).fill(82),
          },
        })
    })
    try {
      await runWithURL(await app.listen({ port: 0, host: '127.0.0.1' }))
    } finally {
      await app.close()
    }
  },
})
