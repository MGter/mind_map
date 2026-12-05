/**
 * Static contracts on the host bundle: digests are opt-in, and the three
 * regeneration paths differ only in whether they may skip an unchanged
 * transcript.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync('lib/index.js', 'utf8')

// 1. per-turn generation is OFF by default
assert.match(source, /enabled: false,\s*\n\s*idleMs: 3e4/, 'DIGEST_DEFAULTS.enabled must default to false')

// 2. the turn/end subscriber does nothing while disabled
assert.match(source, /if \(!this\.config\.enabled\) return/, 'turn/end must be gated by config.enabled')

// 3. on-demand regeneration exists and is hash-aware (force: false)
assert.match(source, /async ensure\(sessionId\) \{\s*\n\s*return await this\.run\(sessionId, \{ force: false \}\)/, 'ensure() must use force: false so an unchanged transcript skips the LLM')

// 4. explicit refresh is still the forced path
assert.match(source, /async refresh\(sessionId\) \{\s*\n\s*return await this\.run\(sessionId, \{ force: true \}\)/, 'refresh() must stay forced')

// 5. the route the client calls
assert.match(source, /route === "POST \/mind-map\/digest\/ensure"/, 'missing /mind-map/digest/ensure route')

// 6. a missing digest layer degrades to 503 rather than throwing
assert.match(source, /digest layer unavailable \(llm service missing\)/, 'missing llm layer must answer 503')

console.log('host-digest: 6 checks passed')
