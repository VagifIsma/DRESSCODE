import { writeFile } from 'node:fs/promises'
import { baseEdition, patterns, type Edition } from '../src/domain/trends'
import { stylingExample } from './studio/data'
import { readEdition, currentEdition, publishEdition, reissue, editionRoot } from '../server/edition'

function examples(edition: Edition) {
  return edition.rules.map((rule) => {
    const example = stylingExample(rule)
    if (!example.length) throw Error('Для приёма «' + rule.title + '» нет примера в контрольном шкафу.')
    return {
      period: rule.start + ' — ' + rule.end,
      rule: patterns[rule.match],
      items: example.map((i) => i.name).join(', '),
    }
  })
}
process.umask(0o077)
const [action, source] = process.argv.slice(2),
  dir = editionRoot()
if (action === 'example' && source) {
  await writeFile(source, JSON.stringify(baseEdition, null, 2) + '\n', { flag: 'wx' })
  console.log('Записан пример', source)
} else if (action === 'current' || (action === 'activate' && source)) {
  const edition = action === 'current' ? await currentEdition(dir) : await reissue(dir, source)
  console.log('Действующий выпуск', edition.version)
  console.table(examples(edition))
} else if (['check', 'publish'].includes(action) && source) {
  const edition = await readEdition(source)
  console.table(examples(edition))
  if (action === 'publish') {
    await publishEdition(dir, edition)
    console.log('Выпуск принят', edition.version)
  }
} else
  throw Error(
    'npm run edition -- example файл.json | check файл.json | publish файл.json | current | activate версия',
  )
