/**
 * PostToolUse (Edit|Write). Validates an edited file under data/ against its schema, with the schemas
 * of the checkout the file is in (a branch in another worktree may have changed them).
 * Exit 2 sends the problems back to Claude so it fixes the file right away.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { editedFile, type HookInput } from './checkout.ts'

const edited = editedFile(JSON.parse(readFileSync(0, 'utf8')) as HookInput)
if (!edited) process.exit(0)
const { root, relativePath, filePath } = edited
if (!relativePath.startsWith('data/') || !relativePath.endsWith('.json')) process.exit(0)

const schemas = pathToFileURL(join(root, 'data/schemas/index.ts')).href
const { schemaForPath } = await (
  import(schemas) as Promise<typeof import('../../data/schemas/index.ts')>
).catch((error: unknown) => {
  // Usually a new worktree without node_modules: say so instead of passing the file unchecked.
  process.stderr.write(
    `${relativePath}: not validated, the schemas in ${root} do not load (${String(error)}). Run npm ci there, then npm run validate.\n`,
  )
  process.exit(2)
})
const schema = schemaForPath(relativePath)
if (!schema) {
  process.stderr.write(`${relativePath}: no schema registered in data/schemas/index.ts\n`)
  process.exit(2)
}

let raw: unknown
try {
  raw = JSON.parse(readFileSync(filePath, 'utf8'))
} catch (error) {
  process.stderr.write(`${relativePath}: invalid JSON (${String(error)})\n`)
  process.exit(2)
}

const result = schema.safeParse(raw)
if (!result.success) {
  const issues = result.error.issues
    .map((issue) => `  ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n')
  process.stderr.write(`${relativePath}: schema validation failed\n${issues}\n`)
  process.exit(2)
}
process.exit(0)
