import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import {
  mkdir,
  readFile,
  writeFile,
  rm,
  mkdtemp,
  cp,
  copyFile,
  access,
  chmod,
  readdir,
} from 'node:fs/promises'
import { join, dirname, resolve } from 'node:path'
import { existsSync } from 'node:fs'

if (process.platform !== 'linux' || process.arch !== 'x64')
  throw Error('Запусти сборку архива в Linux x86-64.')
const out = 'DRESSCODE'
const runtime = process.execPath
const license = process.env.NODE_LICENSE || resolve(dirname(runtime), '../LICENSE')
await access(license)
execFileSync(runtime, ['scripts/studio.mjs'], { stdio: 'inherit' })
await mkdir('delivery', { recursive: true })
await mkdir('.local', { recursive: true })
const root = await mkdtemp('.local/linux-')
const dir = join(root, out)
const target = join(dir, 'runtime')
try {
  await mkdir(target, { recursive: true })
  const { metafile } = await build({
    entryPoints: [
      'server/start.ts',
      'scripts/partner.ts',
      'scripts/partner-example.ts',
      'scripts/edition.ts',
      'scripts/pilot.ts',
      'scripts/snapshot.ts',
    ],
    entryNames: '[name]',
    bundle: true,
    metafile: true,
    platform: 'node',
    target: 'node24',
    format: 'esm',
    external: ['pg-native'],
    outdir: target,
    outExtension: { '.js': '.mjs' },
    banner: {
      js: 'import {createRequire as runtimeRequire} from "node:module";import {dirname as runtimeDir} from "node:path";import {fileURLToPath as runtimeFile} from "node:url";const require=runtimeRequire(import.meta.url),__filename=runtimeFile(import.meta.url),__dirname=runtimeDir(__filename);',
    },
  })
  const deps = new Set()
  for (const f of Object.keys(metafile.inputs).filter((n) => n.startsWith('node_modules/'))) {
    let folder = dirname(f)
    while (folder.startsWith('node_modules/')) {
      if (existsSync(join(folder, 'package.json'))) {
        const data = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'))
        if (data.name) {
          deps.add(folder)
          break
        }
      }
      folder = dirname(folder)
    }
  }
  const notices = []
  for (const folder of [...deps].sort()) {
    const meta = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'))
    const files = (await readdir(folder)).filter((name) =>
      /^(licen[cs]e|copyright|notice)([.\-_].*)?$/i.test(name),
    )
    const lines = await Promise.all(
      files.map((name) => readFile(join(folder, name), 'utf8').catch(() => '')),
    )
    notices.push(
      meta.name +
        ' ' +
        meta.version +
        ' · ' +
        JSON.stringify(meta.license) +
        '\n' +
        (lines.join('\n') || 'https://www.npmjs.com/package/' + meta.name + '/v/' + meta.version),
    )
  }
  await writeFile(join(target, 'THIRD-PARTY-NOTICES.txt'), notices.join('\n\n'))
  await Promise.all([
    cp('dist', join(dir, 'dist'), { recursive: true }),
    copyFile(runtime, join(target, 'node')),
    copyFile(license, join(target, 'NODE-LICENSE.txt')),
    copyFile('start-dresscode.sh', join(dir, 'start-dresscode.sh')),
    copyFile('.env.example', join(dir, '.env.example')),
    copyFile('docs/vision-benchmark.json', join(dir, 'vision-benchmark.json')),
    copyFile('delivery/DRESSCODE-studio.html', join(dir, 'DRESSCODE-studio.html')),
    ...['performance-web.json', 'performance-android.json'].map((n) =>
      copyFile(join('docs', n), join(dir, n)),
    ),
    ...['LAUNCH', 'PARTNERS', 'OPERATION', 'MODELS', 'IMAGERY', 'STUDIO'].map((n) =>
      copyFile('docs/' + n + '.md', join(dir, n + '.md')),
    ),
  ])
  await chmod(join(dir, 'start-dresscode.sh'), 0o755)
  await chmod(join(target, 'node'), 0o755)
  execFileSync('tar', ['-C', root, '-czf', resolve('delivery/DRESSCODE-linux-x64.tar.gz'), out])
  console.log('delivery/DRESSCODE-linux-x64.tar.gz')
} finally {
  await rm(root, { recursive: true, force: true })
}
