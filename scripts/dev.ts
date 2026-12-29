import { createServer as vite } from 'vite'
import { createServer } from '../server/app'
process.umask(0o077)
const api = await createServer({ serve: false, noncommercial: true })
await api.listen({ host: '127.0.0.1', port: 4174 })
const front = await vite({ server: { strictPort: true } })
await front.listen()
front.printUrls()
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.once(signal, () => {
    void Promise.all([front.close(), api.close()]).then(() => process.exit(0))
  })
