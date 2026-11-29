/**
 * An endpoint's SHA-256, base64url without padding: the backend's
 * `endpointHash` for the same endpoint, so the browser finds its own
 * device in the list without the list holding endpoints.
 */
export async function hashEndpoint(endpoint: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))
  let binary = ''
  for (const byte of digest) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
