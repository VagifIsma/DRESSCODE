import assert from 'node:assert/strict'
import { globSync, readFileSync, statSync } from 'node:fs'
import test from 'node:test'

test('Cyrillic stays in the Russian locale only, including in docs and fixtures', () => {
  const files = globSync([
    '*.{md,html,ts,js,sh,json}',
    '.env.example',
    '{src,server,tests,scripts,public,docs}/**/*',
    'android/app/src/main/{java,res}/**/*',
    'ios/App/App/*.{swift,plist}',
  ])
  const issues: string[] = []
  for (const path of files) {
    if (!statSync(path).isFile() || /\.(webp|png|gif|jpg|onnx|jar|woff2|wasm)$/i.test(path)) continue
    const text = readFileSync(path, 'utf8')
    if (path.replaceAll('\\', '/') === 'src/domain/translations.json') {
      const { phrases, ru } = JSON.parse(text)
      assert.match(ru, /\p{Script=Cyrillic}/u)
      for (const [key, values] of Object.entries(phrases) as [string, string[]][]) {
        assert.equal(values.length, 3)
        assert.ok(values.every((v) => v.trim()))
        assert.match(values[0], /\p{Script=Cyrillic}/u)
        assert.doesNotMatch(key + values.slice(1).join(''), /\p{Script=Cyrillic}/u)
      }
      continue
    }
    // Include escaped Unicode in script and JSON literals.
    const decoded = text.replace(/\\u(?:\{([a-f\d]{1,6})\}|([a-f\d]{4}))/gi, (raw, long, short) => {
      const code = parseInt(long ?? short, 16)
      return code <= 0x10ffff ? String.fromCodePoint(code) : raw
    })
    if (/\p{Script=Cyrillic}/u.test(path + decoded)) issues.push(path)
  }
  assert.deepEqual(issues, [])
})
