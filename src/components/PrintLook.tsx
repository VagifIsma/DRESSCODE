import { useState, useEffect } from 'react'
import { Download, Share2 } from 'lucide-react'
import { native } from '../storage/api'
import { byAsset, illustration } from '../domain/catalog'
import { itemCount, type Garment } from '../domain/model'
import { textile } from './TintedItem'
import { ErrorText } from './common'

function imageFor(item: Garment, img: HTMLImageElement) {
  const key = illustration(item)
  if (item.photo || byAsset[key].color === item.color) return img
  const out = document.createElement('canvas')
  out.width = img.naturalWidth
  out.height = img.naturalHeight
  const ctx = out.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const image = ctx.getImageData(0, 0, out.width, out.height),
    data = image.data
  const { slope, intercept, ramps } = textile(key, item.color)
  for (let j = 0; j < data.length; j += 4) {
    if (!data[j + 3]) continue
    const tone =
      ((0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2]) / 255) * slope + intercept
    const pos = Math.min(4, Math.max(0, tone * 4))
    const index = Math.min(3, Math.floor(pos)),
      a = pos - index
    for (let i = 0; i < 3; i++) data[j + i] = 255 * ((1 - a) * ramps[i][index] + a * ramps[i][index + 1])
  }
  ctx.putImageData(image, 0, 0)
  return out
}

function linesOf(ctx: CanvasRenderingContext2D, title: string, size: number) {
  ctx.font = size + 'px Prata, Georgia, serif'
  const lines: string[] = []
  let line = ''
  for (const word of title.trim().split(/\s+/)) {
    if (line && ctx.measureText(line + ' ' + word).width > 930) {
      lines.push(line)
      line = ''
    }
    if (line) line += ' '
    for (const c of word) {
      if (ctx.measureText(line + c).width > 930) {
        lines.push(line)
        line = ''
      }
      line += c
    }
  }
  return [...lines, line]
}

async function render(target: HTMLElement, items: Garment[], title: string) {
  const layout = target.querySelector<HTMLElement>('.collage')
  if (!layout || !layout.offsetWidth) throw Error()
  const parts = Array.from(layout.querySelectorAll<HTMLElement>('.cutout'))
    .map((el, i) => {
      const img = el.querySelector('img')
      if (!img) throw Error()
      img.loading = 'eager'
      return { img, item: items[i], el, z: Number(getComputedStyle(el).zIndex) || 0 }
    })
    .sort((a, b) => a.z - b.z)
  if (parts.length !== items.length) throw Error()
  await Promise.all([document.fonts.ready, ...parts.map((p) => p.img.decode())])
  const paper = document.createElement('canvas')
  paper.width = 1080
  paper.height = 1350
  const ctx = paper.getContext('2d')!
  ctx.fillStyle = '#f8f6f0'
  ctx.fillRect(0, 0, paper.width, paper.height)
  ctx.fillStyle = ctx.strokeStyle = '#181614'
  ctx.font = '1000 52px Arial, sans-serif'
  ctx.lineWidth = 1.7
  let left = 70
  for (const c of 'DRESSCODE') {
    ctx.fillText(c, left, 99)
    ctx.strokeText(c, left, 99)
    left += ctx.measureText(c).width - 2.4
  }
  ctx.textAlign = 'right'
  ctx.font = '650 26px "Manrope Variable", sans-serif'
  ctx.fillText(itemCount(items.length).toUpperCase(), 1009, 96)
  ctx.fillRect(70, 139, 940, 2)
  let size = 82,
    lines = linesOf(ctx, title, size)
  while ((lines.length > 2 || lines.length * size > 157) && size > 36) {
    size -= 2
    lines = linesOf(ctx, title, size)
  }
  const caption = 1290 - lines.length * size * 1.17
  ctx.textAlign = 'left'
  lines.forEach((line, i) => ctx.fillText(line, 67, caption + (i + 1) * size * 1.17 - 16))
  ctx.fillStyle = '#832337'
  ctx.fillRect(70, caption - 35, 104, 5)
  const height = Math.min(905, caption - 244),
    width = height * 1.05
  const top = 175 + (caption - 244 - height) * 0.5
  const scale = width / layout.offsetWidth
  for (const { item, img, el } of parts) {
    const w = el.offsetWidth * scale,
      h = el.offsetHeight * scale
    const x = (1080 - width) / 2 + el.offsetLeft * scale + w / 2
    const y = top + el.offsetTop * scale + h / 2
    const ratio = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    const dw = img.naturalWidth * ratio,
      dh = img.naturalHeight * ratio
    const angle = parseFloat(getComputedStyle(el).getPropertyValue('--angle')) || 0
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((angle * Math.PI) / 180)
    ctx.shadowColor = '#2b1d0f31'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 15
    ctx.drawImage(imageFor(item, img), -dw / 2, -dh / 2, dw, dh)
    ctx.restore()
  }
  return paper.toDataURL('image/png')
}

export default function PrintLook({
  target,
  items,
  title,
}: {
  target: HTMLElement
  items: Garment[]
  title: string
}) {
  const [url, show] = useState(''),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  useEffect(() => {
    let live = true
    void render(target, items, title)
      .then((url) => {
        if (live) show(url)
      })
      .catch(() => {
        if (live) warn('Не удалось открыть изображения. Проверь, доступны ли все фотографии.')
      })
    return () => {
      live = false
    }
  }, [target, items, title])
  async function save() {
    const name = 'dresscode-look.png'
    if (!native) {
      const link = document.createElement('a')
      link.download = name
      link.href = url
      document.body.append(link)
      link.click()
      link.remove()
      return
    }
    warn('')
    wait(true)
    try {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ])
      const result = await Filesystem.writeFile({
        path: name,
        directory: Directory.Cache,
        data: url.split(',')[1],
      })
      try {
        await Share.share({ files: [result.uri], dialogTitle: 'Сохранить или поделиться' })
      } finally {
        await Filesystem.deleteFile({ path: name, directory: Directory.Cache }).catch(() => {})
      }
    } catch {
      warn('Файл не отправлен. Можно повторить попытку.')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="drawer-body">
        {url ? (
          <img className="look-poster" alt={'Карточка «' + title + '»'} src={url} />
        ) : (
          !error && <p role="status">Собираем изображение…</p>
        )}
        <p className="muted mt">
          PNG · 1080 × 1350. В файле только название образа и изображения вещей. Проверь, что на снимках
          нет личных деталей.
        </p>
        <ErrorText message={error} />
      </div>
      <div className="drawer-footer">
        <button className="primary" disabled={!url || busy} onClick={() => void save()}>
          {native ? (
            <>
              Сохранить или поделиться <Share2 size={20} />
            </>
          ) : (
            <>
              Скачать PNG <Download size={20} />
            </>
          )}
        </button>
      </div>
    </>
  )
}
