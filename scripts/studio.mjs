import { build } from 'esbuild'
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const folder = 'public/wardrobe'
const pictures = {}
for (const file of (await readdir(folder)).filter((name) => name.endsWith('.webp')).sort()) {
  pictures[file.slice(0, -5)] =
    'data:image/webp;base64,' + (await readFile(join(folder, file))).toString('base64')
}
const { outputFiles } = await build({
  entryPoints: ['scripts/studio/App.tsx'],
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  bundle: true,
  write: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  minify: true,
})
const code = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const css = await readFile('scripts/studio/style.css', 'utf8')
const faces = []
for (const [dir, name, weight, file] of [
  ['@fontsource-variable/manrope', 'Manrope', '200 800', 'wght'],
  ['@fontsource/prata', 'Prata', '400', '400'],
]) {
  for (const [subset, range] of [
    ['cyrillic', 'U+0400-052F,U+2116'],
    ['latin', 'U+0000-00FF,U+2000-206F,U+20BC-20BD,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'],
  ]) {
    const path = join(
      'node_modules',
      dir,
      'files',
      name.toLowerCase() + '-' + subset + '-' + file + '-normal.woff2',
    )
    const font = (await readFile(path)).toString('base64')
    faces.push(
      `@font-face{font-family:${name};font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${font}) format('woff2');unicode-range:${range}}`,
    )
  }
}
const notices = []
for (const name of [
  'react',
  'react-dom',
  'scheduler',
  'zod',
  'papaparse',
  'lucide-react',
  '@fontsource-variable/manrope',
  '@fontsource/prata',
]) {
  const license = await readFile(join('node_modules', name, 'LICENSE'), 'utf8')
  notices.push(name + '\n' + license.replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
}
const output = 'delivery/DRESSCODE-studio.html'
await mkdir('delivery', { recursive: true })
await writeFile(
  output,
  `<!doctype html>
<html lang="ru">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>DRESSCODE · Студия</title>
<style>${faces.join('\n')}
${css}</style></head>
<body><div id="studio"></div><noscript>Для работы Студии включи JavaScript в браузере.</noscript>
<template id="licenses"><pre>${notices.join('\n\n')}</pre></template>
<script>const STUDIO_IMAGES=${JSON.stringify(pictures)};
${code}</script></body></html>`,
)
console.log(output, '·', Object.keys(pictures).length, 'иллюстрации')
