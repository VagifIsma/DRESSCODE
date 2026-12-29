import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cp, copyFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const out = resolve('.local/pages')
export default defineConfig({
  root: resolve('demo'),
  base: './',
  publicDir: false,
  build: { outDir: out, emptyOutDir: true },
  plugins: [
    react(),
    {
      name: 'sample-assets',
      async writeBundle() {
        await cp('public/wardrobe', resolve(out, 'wardrobe'), { recursive: true })
        await copyFile('public/licenses.txt', resolve(out, 'licenses.txt'))
        await writeFile(resolve(out, '.nojekyll'), '')
      },
    },
  ],
})
