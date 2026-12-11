export const DEMO_EMAIL_DOMAIN = '@demo.tromate.local'

/**
 * Controls whether [DEMO] / SAMPLE records are exposed on the public Marketplace.
 * - Production (`NODE_ENV === 'production'`): OFF by default so sample data never leaks to production.
 * - Development / Test: ON by default unless `ENABLE_DEMO_DATA=false` (or `0`) is explicitly configured.
 */
export function isDemoModeEnabled(): boolean {
  const raw = (process.env.ENABLE_DEMO_DATA || '').trim().toLowerCase()
  if (raw === 'true' || raw === '1' || raw === 'yes') return true
  if (raw === 'false' || raw === '0' || raw === 'no') return false
  return process.env.NODE_ENV !== 'production'
}
