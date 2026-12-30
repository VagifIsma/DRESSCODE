import { build } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const target = process.env.DRESSCODE_API_ORIGIN
const guest = process.argv.includes('--guest')
if (guest === !!target) throw Error('Choose --guest or set DRESSCODE_API_ORIGIN.')
if (target) {
  const url = new URL(target)
  if (url.origin !== target || url.protocol !== 'https:')
    throw Error('Use the exact HTTPS API origin without a path, credentials or query.')
  const check = await fetch(target + '/api/health', {
    redirect: 'error',
    signal: AbortSignal.timeout(60000),
  })
  if (!check.ok || (await check.json()).product !== 'DRESSCODE')
    throw Error('DressCode backend health check failed.')
  const identity = await fetch(target + '/api/identity', {
    redirect: 'error',
    headers: { 'x-dresscode': '1' },
  })
  if (!identity.ok || !(await identity.json()).emailCodes)
    throw Error('Verify Supabase Auth before publishing a connected build.')
}
const outDir = resolve('dist-web')
process.env.VITE_STATIC_PREVIEW = guest ? '1' : '0'
await build({ build: { outDir, emptyOutDir: true } })
const { headers } = JSON.parse(await readFile('vercel.json', 'utf8'))
await writeFile(
  resolve(outDir, 'vercel.json'),
  JSON.stringify(
    {
      framework: null,
      headers,
      ...(target ? { rewrites: [{ source: '/api/:path*', destination: target + '/api/:path*' }] } : {}),
    },
    null,
    2,
  ),
)
