// Lab checks with the real ranking code and a fresh guest profile.
// Requires a production web build. No user account or external analytics.
import { chromium, _android } from 'playwright'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createServer } from '../server/app.ts'

const percentile = (values, p) => {
  const ordered = [...values].sort((a, b) => a - b)
  return ordered[Math.ceil(p * ordered.length) - 1]
}

async function ranking(page) {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
        import { recommend, RULESET, validateSelection } from './src/domain/stylist'
        import { fresh } from './src/domain/model'
        import { library } from './src/domain/catalog'
        export async function measure() {
          const table=[]
          for(const size of [5,30,150,500]){
            let items=Array.from({length:size}, (_,i)=>({
              ...library[i%library.length], id:'bench-'+i.toString().padStart(4,'0')
            }))
            const measurements=[]
            const modes=['classic','warm','classic','bold','simple']
            for (let n=0;n<45;n++){
              const v=fresh('2026-12-28')
              v.items=items
              v.day.custom=true
              v.day.weather={...v.day.weather,temp:12+n%15,later:5+n%20,confirmed:true}
              v.day.occasion=n%3?'office':'everyday'
              v.day.outside=n%2?'long':'short'
              v.day.mode=modes[n%5]
              if(n%3===0)v.diary=[{
                id:'record',date:'2026-12-27',at:1,status:'worn',items:items.slice(1,4).map(i=>i.id),
                temp: v.day.weather.temp, title:'Вчера', occasion:v.day.occasion
              }]
              // Yield to the main thread between independent requests.
              await new Promise(resolve=>setTimeout(resolve,5))
              const start=performance.now()
              const result=recommend(v)
              const ms=performance.now()-start
              if(!result.looks.length || result.looks.some(o=>!validateSelection(v,o.pieces.map(i=>i.id)))) throw Error('No valid combination at '+size)
              if(n>=5)measurements.push(Math.round(ms*100)/100)
            }
            table.push({size,measurements})
          }
          return {rules:RULESET,table}
        }
      `,
    },
    platform: 'browser',
    format: 'iife',
    globalName: 'LocalDresscodeLab',
    minify: true,
    bundle: true,
    write: false,
    target: 'es2020',
  })
  const result = await page.evaluate(
    '(()=>{' + outputFiles[0].text + '\nreturn LocalDresscodeLab.measure()})()',
  )
  for (const row of result.table) {
    row.p50 = percentile(row.measurements, 0.5)
    row.p95 = percentile(row.measurements, 0.95)
    row.max = Math.max(...row.measurements)
    console.log(row.size, 'вещей, p95', row.p95, 'мс')
  }
  return result
}

async function visit(browser, url, viewport, isMobile) {
  const context = await browser.newContext({
    viewport,
    isMobile,
    hasTouch: isMobile,
    locale: 'ru-RU',
    timezoneId: 'Asia/Baku',
  })
  try {
    const page = await context.newPage()
    await page.addInitScript(() => {
      const report = { lcp: 0, cls: 0, maxInteraction: 0, write: 0, outfitPaint: 0 }
      const events = []
      let submitted = 0
      // Observe this isolated guest exercise only. No item or user data is read.
      const transaction = IDBDatabase.prototype.transaction
      IDBDatabase.prototype.transaction = function (...args) {
        const tx = transaction.apply(this, args)
        if (
          submitted &&
          !report.outfitPaint &&
          tx.mode === 'readwrite' &&
          tx.objectStoreNames.contains('data')
        ) {
          const at = performance.now()
          tx.addEventListener('complete', () => {
            report.write += Math.round((performance.now() - at) * 10) / 10
          })
        }
        return tx
      }
      document.addEventListener(
        'click',
        (event) => {
          if (event.target.closest('button')?.textContent.trim() !== 'Собрать образ') return
          submitted = performance.now()
          const check = async () => {
            const images = Array.from(document.querySelectorAll('main .cutout img'))
            if (document.querySelector('dialog[open]') || images.length !== 3) {
              requestAnimationFrame(check)
              return
            }
            await Promise.all(images.map((img) => img.decode()))
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                report.outfitPaint = Math.round(performance.now() - submitted)
              }),
            )
          }
          requestAnimationFrame(check)
        },
        true,
      )
      let start = 0,
        last = 0,
        sum = 0
      const collect = (type, each, options = {}) => {
        new PerformanceObserver((list) => list.getEntries().forEach(each)).observe({
          type,
          buffered: true,
          ...options,
        })
      }
      collect('largest-contentful-paint', (entry) => {
        report.lcp = Math.round(entry.startTime)
      })
      collect('layout-shift', (entry) => {
        if (entry.hadRecentInput) return
        if (last === 0 || entry.startTime - last >= 1000 || entry.startTime - start >= 5000) {
          start = entry.startTime
          sum = 0
        }
        last = entry.startTime
        sum += entry.value
        report.cls = Math.max(report.cls, sum)
      })
      collect(
        'event',
        (entry) => {
          if (entry.interactionId) {
            report.maxInteraction = Math.max(report.maxInteraction, entry.duration)
            events.push([
              entry.name,
              entry.target?.closest('button')?.getAttribute('class'),
              entry.target?.closest('button')?.textContent?.slice(-28),
              entry.duration,
              Math.round(entry.processingStart - entry.startTime),
              Math.round(entry.processingEnd - entry.processingStart),
            ])
          }
        },
        { durationThreshold: 16 },
      )
      window.dressLab = report
      window.dressEvents = events
    })
    await page.goto(url)
    const get = (name) => page.getByRole('button', { name, exact: true })
    const hit = async (name) => (isMobile ? get(name).tap() : get(name).click())
    await get('Выбрать свои вещи').waitFor()
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode().catch(() => {})))
    })
    await page.waitForTimeout(350)
    for (const label of [
      'Выбрать свои вещи',
      'Джемпер в рубчик',
      'Прямые джинсы',
      'Белые кеды',
      'Собрать образ',
    ])
      await hit(label)
    await page.waitForFunction(() => window.dressLab.outfitPaint > 0, null, { timeout: 8000 })
    await hit('Надену')
    await page.waitForTimeout(450)
    if (process.env.DRESSCODE_TIMINGS)
      console.log(
        'slowest',
        await page.evaluate(() => window.dressEvents.sort((a, b) => b[3] - a[3]).slice(0, 2)),
      )
    const metrics = await page.evaluate(() => window.dressLab)
    assert(metrics.lcp > 0 && metrics.outfitPaint > 0)
    metrics.write = Math.round(metrics.write * 10) / 10
    metrics.cls = Math.round(metrics.cls * 10000) / 10000
    return metrics
  } finally {
    await context.close()
  }
}

async function web() {
  const app = await createServer({ target: ':memory:', noncommercial: false })
  let browser
  try {
    const url = await app.listen({ port: 0, host: '127.0.0.1' })
    browser = await chromium.launch()
    const page = await browser.newPage()
    const engine = await ranking(page)
    await page.close()
    const views = []
    for (const [width, height, phone] of [
      [1440, 900, false],
      [390, 844, true],
    ]) {
      const runs = []
      for (let i = 0; i < 5; i++) runs.push(await visit(browser, url, { width, height }, phone))
      const p75 = Object.fromEntries(
        Object.keys(runs[0]).map((k) => [
          k,
          percentile(
            runs.map((r) => r[k]),
            0.75,
          ),
        ]),
      )
      views.push({ width, height, phone, runs, p75 })
      console.log(width, 'p75', p75)
    }
    return { environment: 'Chromium ' + browser.version() + ', Linux x64, localhost', engine, views }
  } finally {
    await browser?.close()
    await app.close()
  }
}

async function emulator(serial) {
  assert(/^emulator-\d+$/.test(serial), 'Укажи номер эмулятора для тестового устройства')
  const device = (await _android.devices()).find((d) => d.serial() === serial)
  assert(device, 'Эмулятор недоступен')
  try {
    const view = await device.webView({ pkg: 'studio.dresscode.wardrobe' }, { timeout: 7000 })
    const page = await view.page()
    assert.equal(new URL(page.url()).hostname, 'localhost')
    const engine = await ranking(page)
    const version = await page.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0])
    return { environment: 'Android emulator, WebView ' + version, engine }
  } finally {
    await device.close()
  }
}

const serial = process.env.DRESSCODE_EMULATOR
const report = {
  method:
    '5 разогревов и 40 пересчётов для каждого размера шкафа. Повторяются вещи из каталога с разными идентификаторами. Время в миллисекундах, без отрисовки и сохранения.',
  ...(serial
    ? {}
    : {
        load: 'Пять новых профилей на каждый размер окна. P75 загрузки LCP в мс, сдвигов CLS и наибольшей длительности взаимодействия с порогом Event Timing 16 мс. Лабораторная оценка, без полевых данных INP. Write — время транзакций IndexedDB при добавлении трёх вещей. OutfitPaint — от клика до отрисовки с декодированными картинками и двумя кадрами браузера, включая сохранение.',
      }),
  ...(await (serial ? emulator(serial) : web())),
}
const file = '.local/performance-' + (serial ? 'android' : 'web') + '.json'
await mkdir('.local', { recursive: true })
await writeFile(file, JSON.stringify(report, null, 2) + '\n')
console.log(file)
