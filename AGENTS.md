# AGENTS.md

dsh web plugin; one session = one dot in a cloud. Current invariants live in
`test/contracts.test.mjs`, not in prose.

Commands:
- `node scripts/build-client.mjs` → dev bundle only
- `node scripts/build-client.mjs --publish` → `client/client.js`; then restart
  dsh before publishing again
- `node --test "test/*.test.mjs"` → all contracts
- `node scripts/check-docs.mjs` → agent-doc budget/staleness lint

Non-negotiables:
- Don't update from upstream blindly; this fork diverges heavily.
- Digests are opt-in (`DIGEST_DEFAULTS.enabled = false`); auto-push is shelved.
- Add both `zh` and `en` for every user-visible string.
- Rebuild `lib/index.js` and `client/client.js` after source changes.
