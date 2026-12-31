import { build } from 'vite'
import { build as bundle } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const output = '.local/vercel-release'
process.env.VITE_STATIC_PREVIEW = '0'
await build({ build: { outDir: output + '/public', emptyOutDir: true } })
await mkdir(output + '/api', { recursive: true })
await bundle({
  entryPoints: ['server/vercel.ts'],
  platform: 'node',
  format: 'esm',
  target: 'node24',
  bundle: true,
  packages: 'external',
  outfile: output + '/api/index.mjs',
})
const { packages } = JSON.parse(await readFile('package-lock.json', 'utf8'))
const deps = [
  '@fastify/cookie',
  '@fastify/rate-limit',
  '@fastify/static',
  '@simplewebauthn/server',
  'fastify',
  'image-size',
  'jose',
  'papaparse',
  'pg',
  'web-push',
  'zod',
]
await writeFile(
  output + '/package.json',
  JSON.stringify({
    name: 'dresscode-live',
    private: true,
    type: 'module',
    engines: { node: '24.x' },
    dependencies: Object.fromEntries(
      deps.map((name) => [name, packages['node_modules/' + name].version]),
    ),
  }),
)
const { headers } = JSON.parse(await readFile('vercel.json', 'utf8'))
await writeFile(
  output + '/vercel.json',
  JSON.stringify(
    {
      headers,
      framework: null,
      outputDirectory: 'public',
      functions: { 'api/index.mjs': { maxDuration: 60, regions: ['fra1'] } },
      rewrites: [{ source: '/api/:path*', destination: '/api/index?__dc_route=:path*' }],
    },
    null,
    2,
  ),
)
