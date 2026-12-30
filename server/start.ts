import { automaticBackup } from './safeSnapshots'
import { createServer } from './app'
const host = process.env.DRESSCODE_HOST || '127.0.0.1'
if (
  !['localhost', '127.0.0.1', '::1'].includes(host) &&
  !process.env.PUBLIC_ORIGIN?.startsWith('https://')
) {
  throw Error('Set PUBLIC_ORIGIN to the HTTPS origin before binding to a public interface.')
}
if (process.env.DRESSCODE_MANAGED === '1') {
  if (
    !process.env.SUPABASE_URL ||
    !process.env.SUPABASE_PUBLISHABLE_KEY ||
    !process.env.DRESSCODE_VAULT_KEY ||
    !/^postgres(ql)?:\/\//.test(process.env.DATABASE_URL ?? '')
  )
    throw Error('Configure PostgreSQL, the vault key and Supabase Auth before starting this deployment.')
}
process.umask(0o077)
const server = await createServer({
  noncommercial:
    process.env.NONCOMMERCIAL_PREVIEW === '1' ||
    (!process.env.PUBLIC_ORIGIN && process.env.NODE_ENV !== 'production'),
})
const stopBackups = automaticBackup(process.env.DATABASE_URL || '.local/data/dresscode.sqlite')
if (stopBackups) server.addHook('onClose', async () => stopBackups())
const location = await server.listen({ host, port: Number(process.env.PORT || 4173) })
console.log('DRESSCODE', location)
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => void server.close())
