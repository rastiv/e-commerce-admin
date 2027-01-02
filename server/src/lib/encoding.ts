// Byte encodings with the APIs that both the Workers runtime and browsers
// have, so no Node Buffer

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

// URL and cookie safe: no `+`, `/` or `=` padding
export const toBase64Url = (bytes: Uint8Array) =>
  toBase64(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')

export const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
