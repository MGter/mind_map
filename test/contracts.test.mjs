/**
 * The design invariants that used to live as prose in PATCHES.md and
 * docs/TODO-force-layout.md. Each one is cheaper to keep true here than to
 * re-explain in a document that drifts.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const graph = fs.readFileSync('src/graph/graph-surface.js', 'utf8')
const bundle = fs.readFileSync('client/client.js', 'utf8')
const css = fs.readFileSync('src/client/mind-map.module.css', 'utf8')

// ---- one dot per session, radius is a pure function of degree -----------
assert.match(graph, /var DOT_MIN_R = 1\.7;/, 'dot radius floor must stay 1.7px')
assert.match(graph, /var DOT_MAX_R = 11;/, 'dot radius cap must stay 11px')
assert.match(graph, /var DOT_R_SCALE = 1\.3;/, 'dot radius scale must stay 1.3')
assert.match(
  graph,
  /var radiusFor = function \(degree\) \{\s*\n\s*var value = DOT_MIN_R \+ DOT_R_SCALE \* Math\.sqrt\(/,
  'radius must be min + scale*sqrt(degree), not a lookup table',
)

// ---- exactly three relation kinds, plus a defensive 'other' ------------
for (const kind of ['ws', 'tag', 'lineage']) {
  assert.match(graph, new RegExp(`${kind}: dark \\?`), `edge palette lost the ${kind} kind`)
}
assert.ok(!/graphKind: "group"/.test(graph), 'no fourth relation kind is introduced')

// ---- tag nodes are hollow rings, never session dots --------------------
assert.match(graph, /node\.type !== "tagNode"/, 'tag nodes must be recognised by type')
assert.match(graph, /arc\(/, 'dots are drawn with arc(), not rounded rects')

// ---- no overlap: a geometric pass runs before persistence --------------
assert.match(graph, /var resolveOverlaps = function \(sim\)/, 'the de-overlap pass must exist')
assert.match(graph, /resolveOverlaps\(sim\)/, 'and must be invoked')

// ---- running sessions breathe slowly, not strobe ----------------------
assert.match(graph, /Math\.sin\(/, 'the running pulse is sinusoidal')
assert.ok(!/setInterval\([^)]*,\s*(?:1[0-9]|[0-9])\)/.test(graph), 'no sub-100ms timers in the graph')

// ---- the shipped bundle is a single parseable loader module -----------
assert.ok(bundle.startsWith('window.__ModuleLoader__.load({'), 'bundle must open with the loader banner')
assert.ok(bundle.trimEnd().endsWith('});'), 'bundle must close the loader call')
assert.ok(!bundle.includes('file://'), 'no file:// paths in the bundle')
assert.ok(!bundle.includes('D:\\'), 'no Windows absolute paths in the bundle')
new vm.Script(bundle, { filename: 'client.js' })

// ---- plugin CSS is namespaced so it cannot leak into the shell --------
assert.ok(bundle.includes('.tm_'), 'built CSS must carry the tm_ class prefix')
assert.ok(bundle.includes('data-plugin-css'), 'CSS must ship as a data-plugin-css module')
assert.ok(!/^\s*\.react-flow__node\s*\{/m.test(css), 'must not restyle a host-owned class globally')

// ---- bilingual copy stays in lockstep ---------------------------------
const i18n = fs.readFileSync('src/client/i18n.ts', 'utf8')
const zhBlock = i18n.slice(i18n.indexOf('const zh:'), i18n.indexOf('const en:'))
const enBlock = i18n.slice(i18n.indexOf('const en:'))
const keys = (block) => new Set([...block.matchAll(/'([a-zA-Z][\w.]*)':/g)].map((m) => m[1]))
const zhKeys = keys(zhBlock)
const enKeys = keys(enBlock)
const missingEn = [...zhKeys].filter((key) => !enKeys.has(key))
const missingZh = [...enKeys].filter((key) => !zhKeys.has(key))
assert.deepEqual(missingEn, [], 'English dictionary is missing: ' + missingEn.join(', '))
assert.deepEqual(missingZh, [], 'Chinese dictionary is missing: ' + missingZh.join(', '))

console.log(`contracts: radius/edges/tag-nodes/overlap/bundle/css/i18n ok (${zhKeys.size} keys)`)
