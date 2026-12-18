/**
 * The acquisition source of this browsing session — "where this visitor came
 * from" — so the owner's ERP analytics can split paid (Google Ads) traffic from
 * organic, and attribute bookings to ads.
 *
 * Computed ONCE, on the first call (the landing page, where the ad click id is
 * still in the URL), then cached for the whole session: later pages no longer
 * carry `gclid`, so a per-page recompute would lose the attribution. The small
 * vocabulary it returns is mirrored by `_is_paid` in the ERP's
 * web_analytics_service.py — keep the two in step.
 *
 * Own module (not web-analytics.ts) so the booking client can import it without
 * a cycle (web-analytics.ts already imports booking-api.ts).
 */
const KEY = 'wa_src'
let cached = ''

function compute(): string {
  if (typeof window === 'undefined') return 'direct'
  try {
    const p = new URLSearchParams(location.search)
    const utmSource = (p.get('utm_source') || '').toLowerCase()
    const paidMedium = /cpc|ppc|paid|ads?/.test((p.get('utm_medium') || '').toLowerCase())
    // Google Ads auto-tagging (gclid) or its privacy-safe variants, or a Google
    // paid utm.
    if (p.get('gclid') || p.get('gbraid') || p.get('wbraid') ||
        (utmSource.includes('google') && paidMedium)) {
      return 'google_ads'
    }
    if (paidMedium && utmSource) return `${utmSource}_paid`.slice(0, 40)
    if (utmSource) return utmSource.slice(0, 40) // tagged, non-paid campaign
    // Otherwise classify the referrer.
    const ref = document.referrer
    if (!ref) return 'direct'
    let host = ''
    try {
      host = new URL(ref).hostname.replace(/^www\./, '')
    } catch {
      return 'direct'
    }
    if (host === location.hostname) return 'direct'
    if (/google|bing|yahoo|duckduckgo|ecosia|baidu/.test(host)) return 'organic_search'
    if (/instagram|facebook|fb\.(com|me)|t\.co|twitter|x\.com|wa\.me|whatsapp|youtube|linkedin|pinterest/.test(host)) {
      return 'social'
    }
    return 'referral'
  } catch {
    return 'direct'
  }
}

export function webSource(): string {
  if (cached) return cached
  try {
    const saved = sessionStorage.getItem(KEY)
    if (saved) return (cached = saved)
  } catch {
    // storage blocked — recompute (and skip caching) below
  }
  cached = compute()
  try {
    sessionStorage.setItem(KEY, cached)
  } catch {
    // ignore
  }
  return cached
}
