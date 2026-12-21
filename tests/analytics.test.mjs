import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTracker, deviceType, pageviewProperties, shouldTrack, uuidv7 } from '../assets/js/analytics.js'

test('uuidv7 starts with the time in milliseconds and carries the version and variant bits', () => {
  const now = Date.UTC(2026, 11, 21, 15)
  const id = uuidv7(now, new Uint8Array(10).fill(0xff))
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.equal(parseInt(id.replace(/-/g, '').slice(0, 12), 16), now)
})

test('deviceType follows the width of the screen', () => {
  assert.equal(deviceType(360), 'Mobile')
  assert.equal(deviceType(800), 'Tablet')
  assert.equal(deviceType(1440), 'Desktop')
})

test('shouldTrack only on the published site, never on a local copy', () => {
  assert.equal(shouldTrack({ protocol: 'https:', hostname: 'language-laboratory.github.io' }), true)
  assert.equal(shouldTrack({ protocol: 'file:', hostname: '' }), false)
  assert.equal(shouldTrack({ protocol: 'http:', hostname: 'localhost' }), false)
  assert.equal(shouldTrack({ protocol: 'http:', hostname: '127.0.0.1' }), false)
})

test('pageviewProperties describes the visit without making a person', () => {
  const props = pageviewProperties({
    url: 'https://language-laboratory.github.io/tetis/?utm_source=meta',
    referrer: 'https://l.instagram.com/',
    screen: { width: 390, height: 844 },
    viewport: { width: 390, height: 760 },
    campaign: { utm_source: 'meta' },
    sessionId: 'sessao-1',
  })
  assert.equal(props.$current_url, 'https://language-laboratory.github.io/tetis/?utm_source=meta')
  assert.equal(props.$host, 'language-laboratory.github.io')
  assert.equal(props.$pathname, '/tetis/')
  assert.equal(props.$referrer, 'https://l.instagram.com/')
  assert.equal(props.$referring_domain, 'l.instagram.com')
  assert.equal(props.$device_type, 'Mobile')
  assert.equal(props.$screen_width, 390)
  assert.equal(props.$viewport_height, 760)
  assert.equal(props.$session_id, 'sessao-1')
  assert.equal(props.utm_source, 'meta')
  assert.equal(props.$process_person_profile, false)
})

test('pageviewProperties marks a visit without referrer as direct', () => {
  const props = pageviewProperties({
    url: 'https://language-laboratory.github.io/tetis/',
    referrer: '',
    screen: { width: 1440, height: 900 },
    viewport: { width: 1440, height: 820 },
    campaign: {},
    sessionId: 'sessao-1',
  })
  assert.equal(props.$referrer, '$direct')
  assert.equal(props.$referring_domain, '$direct')
})

test('createTracker sends each event with the visit id and the base properties', () => {
  const sent = []
  const tracker = createTracker({
    anonId: 'visita-1',
    base: { $session_id: 'sessao-1' },
    send: (body) => sent.push(JSON.parse(body)),
    now: () => new Date('2026-12-21T15:00:00Z'),
  })
  tracker.capture('lp_faq_aberta', { pergunta: 'preco' })
  assert.equal(sent.length, 1)
  const [event] = sent[0].batch
  assert.equal(event.event, 'lp_faq_aberta')
  assert.equal(event.distinct_id, 'visita-1')
  assert.equal(event.timestamp, '2026-12-21T15:00:00.000Z')
  assert.equal(event.properties.$session_id, 'sessao-1')
  assert.equal(event.properties.pergunta, 'preco')
})

test('pageviewProperties drops private referrer paths and query strings', () => {
  const props = pageviewProperties({
    url: 'https://language-laboratory.github.io/tetis/',
    referrer: 'https://example.org/account?email=test@example.org',
    screen: {}, viewport: {}, campaign: {}, sessionId: 'test',
  })
  assert.equal(props.$referrer, 'https://example.org/')
})
