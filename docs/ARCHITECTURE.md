# Architecture (current)

A dsh web plugin: one session = one dot in a force-directed cloud. The card
whiteboard (slot grid, workspace frames, drawers, React Flow edges) is gone;
`graphModeGet()` is always true and `src/graph/graph-surface.js` is the canvas.

## Contracts, not prose

The invariants below are executable — `node --test "test/*.test.mjs"` is the
source of truth. Change the code and the test together; don't restate numbers
in a document (the old comments drifted: they said 2.4 px / 15 px while the
constants were 1.7 / 11).

- dot radius = `min(11, 1.7 + 1.3·√degree)` — `test/contracts.test.mjs`
- exactly three relation kinds: `ws`, `tag`, `lineage` — same place
- tag nodes are hollow rings and never persisted
- a geometric de-overlap pass runs before the layout is saved
- zh/en dictionaries must have identical key sets
- the built bundle is one parseable `window.__ModuleLoader__.load` module with
  no absolute paths and `tm_`-prefixed CSS

## Build and publish

- `node scripts/build-client.mjs` → `client/client.dev.js` only (offline
  harness `test/index.html` loads it).
- `node scripts/build-client.mjs --publish` → atomically replaces
  `client/client.js`. The running host cannot see this file change: publish,
  then restart dsh, and never publish twice before the restart.
- Host bundle: `tsdown src/index.ts --format esm --out-dir <tmp>` then copy to
  `lib/index.js`. `lib/index.js` and `client/client.js` are committed.
- After editing source, rebuild both artifacts or the static tests fail.

## Behaviour that is easy to get wrong

- Digests are opt-in: `DIGEST_DEFAULTS.enabled` is false. The client calls
  `POST /mind-map/digest/ensure` (hash-aware, no LLM for unchanged input) and
  `POST /mind-map/digest/refresh` (forced). Auto-push is shelved: the client
  switch exists but the host fan-out is not wired.
- Every user-visible string goes through `t(key)`; add both `zh` and `en`.
- Host routes use the `/mind-map/` prefix, never `/api` (that prefix belongs
  to dsh) and never `/mind_map/`.
- The map lives in the `main` panel slot (`MAP_PANEL_ID`), not an overlay:
  that is why unread lamps work while the map is open.

## Environment

- Node ≥ 22.19 (use Node 24 for pnpm here; Node 20 fails).
- Tests: `node --test "test/*.test.mjs"`. Docs lint: `node scripts/check-docs.mjs`.
- No tsconfig: `tsc` cannot gate this tree today (the half-migrated client has
  ~39 type errors). Don't claim typecheck in docs until it does.
