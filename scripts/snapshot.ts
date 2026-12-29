import { snapshot } from '../server/snapshot'
import { erasurePath } from '../server/erasure'

process.umask(0o077)
const [action, file, destination] = process.argv.slice(2)
const target = process.env.DATABASE_URL || '.local/data/dresscode.sqlite'
const restore = action === 'restore'
try {
  if (!file || !((action === 'save' && !destination) || (restore && destination)))
    throw Error('npm run snapshot -- save копия.sqlite | restore копия.sqlite новая-база.sqlite')
  const journal = erasurePath(target)
  if (!journal || /^postgres(ql)?:\/\//.test(target))
    throw Error('Для этой команды нужна файловая SQLite.')
  const result = await snapshot({
    source: restore ? file : target,
    destination: restore ? destination : file,
    restore,
    journal,
  })
  console.log(
    restore
      ? 'Восстановлена отдельная база. Подключи к ней действующий ERASURE_LOG.'
      : 'Копия готова. Журнал удалений храни отдельно.',
  )
  console.table({
    'Дата снимка': new Date(result.created).toISOString(),
    Аккаунтов: result.accounts,
    'Удалений применено': result.removed,
    Сессий: result.sessions,
  })
} catch (e) {
  console.error(
    e instanceof Error
      ? (e as NodeJS.ErrnoException).code === 'EEXIST'
        ? 'Выбери новое имя файла. Перезапись отключена.'
        : e.message
      : 'Не удалось завершить операцию.',
  )
  process.exitCode = 1
}
