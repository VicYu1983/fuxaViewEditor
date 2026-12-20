import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const srcRoot = join(root, 'src')
const readme = readFileSync(join(root, 'README.md'), 'utf8')
const HEADING = '功能流程索引'

function readSection(markdown, heading) {
  const start = markdown.indexOf(`## ${heading}`)
  if (start < 0) return ''
  const rest = markdown.slice(start + heading.length)
  const next = rest.search(/\r?\n## /)
  return next < 0 ? rest : rest.slice(0, next)
}

function collectBasenames(dir, into = new Set()) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) collectBasenames(join(dir, entry.name), into)
    else into.add(entry.name)
  }
  return into
}

const section = readSection(readme, HEADING)
if (!section) {
  console.error(`README.md 找不到「## ${HEADING}」章節`)
  process.exit(1)
}

const rows = section.split(/\r?\n/).filter((line) => line.startsWith('|'))
const tokens = [...new Set(
  rows.flatMap((row) => [...row.matchAll(/`([^`]+)`/g)].map((match) => match[1].trim())),
)]
const basenames = collectBasenames(srcRoot)

// 含「/」的路徑以 src/ 為根解析；不含「/」的檔名（如 `ViewNameDialog.tsx`）需在 src/ 底下唯一存在。
const missing = tokens.filter((token) => {
  if (token.includes('/')) return !existsSync(join(srcRoot, token.replace(/\/+$/, '')))
  return extname(token) !== '' && !basenames.has(token)
})

if (missing.length) {
  console.error(`README.md「${HEADING}」有 ${missing.length} 條失效路徑：`)
  for (const token of missing) console.error(`  - ${token}`)
  process.exit(1)
}

console.log(`README.md「${HEADING}」路徑檢查通過（${tokens.length} 個 token）。`)
