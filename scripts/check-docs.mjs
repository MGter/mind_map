#!/usr/bin/env node
/**
 * Lint for agent-facing text.
 *
 * Every rule here replaces a sentence that used to be repeated in AGENTS.md or
 * PATCHES.md ("delete the whiteboard model", "keep the docs short"). The
 * documents are allowed to be wrong only until this runs.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DOCS = ['README.md', 'README.zh.md', 'AGENTS.md']
const DOC_DIR = 'docs'
const ARCHIVE = path.join('docs', 'archive')

/** Symbols that were deleted from the code; a doc naming them is stale. */
const REMOVED = [
  'DraftCard', 'StackDrawer', 'StackNode', 'WsFrame', 'grid-layout', 'edge-lattice',
  'cardLayout', 'capacityFor', 'colsForWidth', 'LAYOUT_VERSION',
  'ReactFlow', 'react-flow', '工作区 = 可伸缩的文件夹', '卡片白板',
]

/** Docs may describe history, but only under docs/archive/. */
const BUDGET = {
  total: 24_000,
  perFile: 12_000,
  agents: 4_096,
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (full === ARCHIVE) continue
      walk(full, out)
    } else if (entry.name.endsWith('.md')) {
      out.push(full)
    }
  }
  return out
}

const files = [
  ...DOCS.map((file) => path.join(ROOT, file)).filter((file) => fs.existsSync(file)),
  ...walk(path.join(ROOT, DOC_DIR)),
]

const problems = []
let total = 0

for (const file of files) {
  const rel = path.relative(ROOT, file)
  const text = fs.readFileSync(file, 'utf8')
  const bytes = Buffer.byteLength(text)
  total += bytes

  if (bytes > BUDGET.perFile) {
    problems.push(`${rel}: ${bytes} B exceeds the ${BUDGET.perFile} B per-file budget`)
  }
  if (path.basename(file) === 'AGENTS.md' && bytes > BUDGET.agents) {
    problems.push(`${rel}: ${bytes} B exceeds the ${BUDGET.agents} B root-instruction budget`)
  }

  for (const symbol of REMOVED) {
    const index = text.indexOf(symbol)
    if (index === -1) continue
    const line = text.slice(0, index).split('\n').length
    problems.push(`${rel}:${line}: names removed symbol "${symbol}" (move history to docs/archive/)`)
  }

  // Dead local links: a doc pointing at a file that no longer exists is worse
  // than no doc, because an agent will try to open it.
  for (const match of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    const target = match[1]
    if (/^(?:https?:|mailto:)/.test(target)) continue
    const resolved = path.resolve(path.dirname(file), target)
    if (!fs.existsSync(resolved)) {
      problems.push(`${rel}: dead link "${target}"`)
    }
  }
}

if (total > BUDGET.total) {
  problems.push(`all agent docs: ${total} B exceeds the ${BUDGET.total} B total budget`)
}

if (problems.length > 0) {
  console.error('check-docs: ' + problems.length + ' problem(s)\n  ' + problems.join('\n  '))
  process.exit(1)
}

const byFile = files.map((file) => `${path.relative(ROOT, file)} ${fs.statSync(file).size} B`)
console.log(`check-docs: ${files.length} files, ${total} B total — within budget\n  ` + byFile.join('\n  '))
