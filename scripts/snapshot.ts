import { snapshot } from '../server/snapshot'
import { erasurePath } from '../server/erasure'

process.umask(0o077)
const [action, file, destination] = process.argv.slice(2)
const target = process.env.DATABASE_URL || '.local/data/dresscode.sqlite'
const restore = action === 'restore'
try {
  if (!file || !((action === 'save' && !destination) || (restore && destination)))
    throw Error('npm run snapshot -- save backup.sqlite | restore backup.sqlite new-database.sqlite')
  const journal = erasurePath(target)
  if (!journal || /^postgres(ql)?:\/\//.test(target))
    throw Error('This command requires a file-based SQLite database.')
  const result = await snapshot({
    source: restore ? file : target,
    destination: restore ? destination : file,
    restore,
    journal,
  })
  console.log(
    restore
      ? 'Restored to a separate database. Connect it to the active ERASURE_LOG.'
      : 'Snapshot saved. Store the erasure log separately.',
  )
  console.table({
    'Snapshot date': new Date(result.created).toISOString(),
    Accounts: result.accounts,
    'Deletions applied': result.removed,
    Sessions: result.sessions,
  })
} catch (e) {
  console.error(
    e instanceof Error
      ? (e as NodeJS.ErrnoException).code === 'EEXIST'
        ? 'Choose a new filename. Overwriting is disabled.'
        : e.message
      : 'Couldn’t complete the operation.',
  )
  process.exitCode = 1
}
