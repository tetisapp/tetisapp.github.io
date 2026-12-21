import { POSTHOG, siteOf } from './waitlist.js'

const hex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

/** A time-ordered id, the format PostHog expects in `$session_id` */
export function uuidv7(now = Date.now(), random = crypto.getRandomValues(new Uint8Array(10))) {
  const time = now.toString(16).padStart(12, '0')
  const rand = hex(random)
  const variant = ((parseInt(rand.slice(3, 4), 16) & 0x3) | 0x8).toString(16)
  return `${time.slice(0, 8)}-${time.slice(8, 12)}-7${rand.slice(0, 3)}-${variant}${rand.slice(4, 7)}-${rand.slice(7, 19)}`
}

export const deviceType = (width) => (width < 768 ? 'Mobile' : width < 1024 ? 'Tablet' : 'Desktop')

const LOCAL_HOSTS = new Set(['', 'localhost', '127.0.0.1', '[::1]'])

/** Only the published page reports visits: a copy opened from disk or a local server stays quiet */
export const shouldTrack = ({ protocol, hostname }) => protocol === 'https:' && !LOCAL_HOSTS.has(hostname)

export function pageviewProperties({ url, referrer, screen, viewport, campaign, sessionId }) {
  const { host, pathname } = new URL(url)
  const referringDomain = siteOf(referrer)
  return {
    ...campaign,
    $current_url: url,
    $host: host,
    $pathname: pathname,
    $referrer: referringDomain ? new URL(referrer).origin + '/' : '$direct',
    $referring_domain: referringDomain ?? '$direct',
    $screen_width: screen.width,
    $screen_height: screen.height,
    $viewport_width: viewport.width,
    $viewport_height: viewport.height,
    $device_type: deviceType(viewport.width),
    $session_id: sessionId,
    $process_person_profile: false,
  }
}

/** Fire-and-forget events for one visit, without cookies or storage: the visit id lives only while the page is open */
export function createTracker({ anonId, base, send, now = () => new Date() }) {
  return {
    capture(event, properties = {}) {
      const body = {
        api_key: POSTHOG.key,
        batch: [{ event, distinct_id: anonId, timestamp: now().toISOString(), properties: { ...base, ...properties } }],
      }
      send(JSON.stringify(body))
    },
  }
}

export function beaconSend(body) {
  fetch(`${POSTHOG.host}/batch/`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body,
    keepalive: true,
  }).catch(() => {})
}
