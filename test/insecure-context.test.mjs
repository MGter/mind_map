/**
 * Regression: the map must boot on an INSECURE origin.
 *
 * dsh web is normally opened over plain http on a LAN address
 * (http://10.10.40.32:3080). On such an origin `window.crypto` exists but
 * `crypto.randomUUID` does not — it is only exposed in a secure context
 * (https / localhost / file). The first card insert called it, threw, and the
 * whole map surface died on mount with "slot entry crashed in 'main'": the
 * side panel showed nothing but the 「打开思维图」 placeholder, with no way to
 * reach the graph.
 *
 * This test pins both halves of the fix:
 *   1. no unguarded `crypto.randomUUID()` call is left in the shipped bundle;
 *   2. the fallback really produces a RFC 4122 v4 UUID from getRandomValues
 *      alone, and still prefers the native call when it exists.
 *
 * `node --test test/insecure-context.test.mjs`
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const BUNDLE = new URL('../client/client.js', import.meta.url)
const source = fs.readFileSync(BUNDLE, 'utf8')

/** The helper exactly as it ships inside the bundle. */
function extractHelper() {
  const match = source.match(/function mindMapUuid\(\) \{[\s\S]*?\n\}/)
  assert.ok(match !== null, 'client.js has no mindMapUuid() helper — the insecure-context fallback was lost')
  return match[0] + '\n'
}

/** Run the helper in a fake page whose crypto only offers getRandomValues. */
function runHelper(helper, cryptoLike) {
  // Inside a vm context `globalThis` IS the sandbox, so `globalThis.crypto`
  // resolves to what we pass here — no secure-context extras exist.
  const context = vm.createContext({ crypto: cryptoLike, Math, Uint8Array })
  return vm.runInContext(`${helper}\n mindMapUuid;`, context)
}

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

test('bundle has no unguarded crypto.randomUUID() call', () => {
  const direct = [...source.matchAll(/crypto\.randomUUID\s*\(/g)]
  assert.equal(
    direct.length, 0,
    `found ${direct.length} direct crypto.randomUUID() call(s) — a call site outside the guarded `
    + 'helper crashes the whole map again on http://<lan-ip>',
  )
  const helper = extractHelper()
  assert.ok(helper.includes('api.randomUUID()'), 'the native call must live in the guarded helper')
  assert.ok(
    /typeof api\.randomUUID === "function"/.test(helper),
    'the native call must stay behind a feature check',
  )
  assert.ok(
    helper.includes('api.getRandomValues(bytes)'),
    'the fallback must draw from getRandomValues, not Math.random, whenever it is available',
  )
})

test('every id site goes through the fallback', () => {
  assert.match(source, /function newCardId\(\) \{\n  return `card-\$\{mindMapUuid\(\)\}`;/, 'newCardId lost the fallback')
  assert.ok(
    source.includes('[`edge-${mindMapUuid()}`]'),
    'SpawnPreview / MapCanvas edge ids lost the fallback',
  )
  assert.ok(source.includes('const edgeId = `edge-${mindMapUuid()}`'), 'materialiseEdge lost the fallback')
})

test('fallback builds a v4 UUID from getRandomValues only', () => {
  const helper = extractHelper()
  let draws = 0
  const insecureCrypto = {
    getRandomValues(bytes) {
      draws += 1
      for (let i = 0; i < bytes.length; i += 1) bytes[i] = (i * 37 + draws * 11) & 0xff
      return bytes
    },
    // no randomUUID — exactly what an insecure origin provides
  }
  const uuid = runHelper(helper, insecureCrypto)
  const value = uuid()
  assert.match(value, V4, `not a v4 UUID: ${value}`)
  assert.equal(draws, 1, 'should draw its randomness from getRandomValues once')

  const many = new Set()
  for (let i = 0; i < 200; i += 1) {
    const next = uuid()
    assert.match(next, V4)
    many.add(next)
  }
  assert.equal(many.size, 200, 'ids must not repeat')
})

test('native crypto.randomUUID is preferred when available', () => {
  const helper = extractHelper()
  const native = { randomUUID: () => 'native-called', getRandomValues: () => { throw new Error('should not run') } }
  const uuid = runHelper(helper, native)
  assert.equal(uuid(), 'native-called')
})

test('works when getRandomValues is missing too (Math.random last resort)', () => {
  const helper = extractHelper()
  const uuid = runHelper(helper, undefined)
  assert.match(uuid(), V4)
})
