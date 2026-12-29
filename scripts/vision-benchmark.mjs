// Reproducible integration exercise with local generated flat lays.
// It does not estimate the accuracy of the model on real users' garments.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'

const vite = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'error',
  cacheDir: '.local/bench-vite',
  optimizeDeps: {
    entries: ['src/vision/process.ts'],
    include: ['onnxruntime-web/wasm', 'zod', '@capacitor/core', 'image-size'],
  },
})
await vite.listen()
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage()
  page.on('console', (m) => {
    if (m.text().startsWith('checked ')) console.log(m.text())
  })
  await page.route('**/bench.html', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>Local benchmark</title></html>',
    }),
  )
  await page.goto(vite.resolvedUrls.local[0] + 'bench.html')
  const rows = await page.evaluate(async () => {
    const { Vision, decode } = await import('/src/vision/process.ts')
    const { library, photoSuggestion } = await import('/src/domain/catalog.ts')
    const model = new Vision()
    const output = []
    try {
      for (const sample of library) {
        const file = await (await fetch('/wardrobe/' + sample.asset + '.webp')).blob()
        const original = await decode(file)
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.canvas.width = 480
        ctx.canvas.height = 600
        ctx.fillStyle = '#efede5'
        ctx.fillRect(0, 0, 480, 600)
        const scale = Math.min(402 / original.width, 530 / original.height)
        const w = original.width * scale,
          h = original.height * scale
        ctx.drawImage(original, (480 - w) / 2, (600 - h) / 2, w, h)
        const start = performance.now()
        const { item, masked, warning, options, candidates } = await model.analyze(ctx.canvas)
        const target = photoSuggestion(sample)
        const result = {
          id: sample.asset,
          expected: target.name,
          actual: item.name,
          suggested: options.includes(sample.asset),
          proposedSplit: candidates.length > 1,
          slot: !!item.name && item.slot === sample.slot,
          color: sample.color,
          predictedColor: item.color,
          ms: Math.round(performance.now() - start),
          masked,
          warning,
        }
        output.push(result)
        console.log('checked ' + Object.values(result).join(' | '))
        if (output.length >= 3 && output.every((o) => o.warning.includes('The model is unavailable')))
          throw new Error('The model failed to load.')
      }
    } finally {
      model.stop()
    }
    return output
  })
  await mkdir('.local', { recursive: true })
  await writeFile('.local/vision-benchmark.json', JSON.stringify(rows, null, 2) + '\n')
  const count = (f) => rows.filter(f).length
  console.table({
    samples: rows.length,
    category: count((r) => r.slot),
    name: count((r) => r.expected === r.actual),
    inChoices: count((r) => r.suggested),
    splits: count((r) => r.proposedSplit),
    color: count((r) => r.color === r.predictedColor),
    masked: count((r) => r.masked),
    warnings: count((r) => !!r.warning),
  })
} finally {
  await browser?.close()
  await vite.close()
}
