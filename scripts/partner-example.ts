import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { training } from './training'

process.umask(0o077)
const root = path.resolve('.local/operator-example')
await mkdir(root, { recursive: true })
const data = training(Date.now())
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'
const files = {
  'campaign.json': json(data.campaign),
  'inventory.csv': data.inventory,
  'delta.csv': data.delta,
  'sale.json': json(data.payment),
  'return.json': json(data.refund),
}
for (const [name, value] of Object.entries(files)) await writeFile(path.join(root, name), value)
console.log('Записаны учебные файлы в', root, '· Предложения выключены.')
