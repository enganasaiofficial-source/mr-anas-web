/**
 * Opens the encrypted result files in the browser. Each file under
 * /files/results/ is a 12-byte nonce + AES-GCM ciphertext (see lib/results.ts).
 */
export async function importSealKey(b64: string) {
  const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
}

export async function openSealed(key: CryptoKey, slug: string, path: string) {
  const res = await fetch(`/files/results/${slug}/${path}`)
  if (!res.ok) throw new Error('fetch')
  const buf = new Uint8Array(await res.arrayBuffer())
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12))
}

export function savePdf(pdf: ArrayBuffer, name: string) {
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
