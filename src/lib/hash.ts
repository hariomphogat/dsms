/**
 * SHA-256 over raw file bytes, returned as a 0x-prefixed 32-byte hex string
 * — directly usable as a Solidity `bytes32`.
 *
 * Uses the Web Crypto API, which is available both in the Node.js runtime
 * and in the browser, so the issuance side (server) and the verification
 * side (browser) compute byte-identical hashes.
 */
export async function sha256Hex(
  data: ArrayBuffer | Uint8Array,
): Promise<string> {
  const source = data instanceof Uint8Array ? data : new Uint8Array(data);
  // Copy into a fresh, plain ArrayBuffer so the value is a valid BufferSource
  // regardless of the input's backing buffer.
  const buffer = new ArrayBuffer(source.byteLength);
  new Uint8Array(buffer).set(source);
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0");
  return "0x" + hex;
}

/** True for a 0x-prefixed 32-byte (64 hex char) hash. */
export function isValidHash(value: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(value);
}
