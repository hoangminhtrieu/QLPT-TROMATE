/**
 * Parse the TRUST_PROXY env var for Express `trust proxy`.
 * - unset / "" / "false" -> false (default: use the socket address; X-Forwarded-For is ignored, so it cannot be spoofed)
 * - integer N            -> trust N proxy hops (e.g. 1 behind a single nginx/Cloudflare tunnel)
 * - "loopback" | "linklocal" | "uniquelocal" or comma-separated IP/CIDR list -> trust only those proxies
 * "true" is rejected (returns false) because it trusts every X-Forwarded-For hop and lets clients spoof their IP,
 * which defeats the login/register/chat rate limiters.
 */
export function parseTrustProxy(value: string | undefined): boolean | number | string {
  const v = (value ?? '').trim()
  if (!v || v.toLowerCase() === 'false' || v.toLowerCase() === 'true') return false
  if (/^\d+$/.test(v)) return Number(v)
  return v
}