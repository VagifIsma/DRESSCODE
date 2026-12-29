import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
const server = await createServer({
  server: { host: '127.0.0.1', port: 4849 },
  plugins: [
    {
      name: 'blank',
      configureServer(s) {
        s.middlewares.use('/vector-build', (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><title>Build vectors</title>')
        })
      },
    },
  ],
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: process.env.DRESS_BROWSER || undefined })
  const page = await browser.newPage()
  page.on('console', (msg) => console.log(msg.text()))
  await page.goto(server.resolvedUrls.local[0] + 'vector-build')
  const data = await page.evaluate(async () => {
    const { Vision } = await import('/src/vision/process.ts')
    const { library, photos } = await import('/src/domain/catalog.ts')
    const vision = new Vision(),
      vectors = {}
    try {
      for (const item of library) {
        const vector = await vision.embed(await (await fetch(photos(item))).blob())
        const norm = Math.hypot(...vector)
        if (vector.length !== 512 || !norm) throw Error('Unexpected CLIP output')
        vectors[item.asset] = Array.from(vector, (x) => Math.round((x / norm) * 10000))
        console.log(item.name)
      }
      return vectors
    } finally {
      vision.stop()
    }
  })
  await writeFile('src/vision/catalog-vectors.json', JSON.stringify(data) + '\n')
} finally {
  await browser?.close()
  await server.close()
}
