/**
 * Random ids that work in an insecure context.
 *
 * `crypto.randomUUID()` only exists on a *secure* origin (https, localhost,
 * file). dsh web is commonly opened over plain http on a LAN address
 * (http://10.10.40.32:3080 — that is how this plugin is deployed here), and
 * there `window.crypto` exists while `crypto.randomUUID` is `undefined`.
 * Calling it threw on the first card insert, which crashed the whole map
 * surface on mount ("slot entry crashed in 'main'") and left the side panel
 * showing nothing but the "打开思维图" placeholder.
 *
 * `crypto.getRandomValues()` has no such restriction, so build a UUID v4 from
 * it and only fall back to Math.random if even that is missing.
 */
export function uuid(): string {
  const cryptoApi: Crypto | undefined = typeof globalThis === 'undefined' ? undefined : globalThis.crypto
  if (cryptoApi !== undefined && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()

  const bytes = new Uint8Array(16)
  if (cryptoApi !== undefined && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  }
  // RFC 4122 version 4 + variant bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80

  let hex = ''
  for (let i = 0; i < 16; i += 1) hex += (bytes[i] + 0x100).toString(16).slice(1)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
