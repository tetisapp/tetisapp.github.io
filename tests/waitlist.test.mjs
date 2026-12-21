import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  POSTHOG,
  buildSignupBatch,
  isValidEmail,
  mailtoFallback,
  normalizeEmail,
  readCampaign,
  sendSignup,
} from '../assets/js/waitlist.js'

const NOW = new Date('2026-12-21T15:00:00Z')
const PAGE = 'https://language-laboratory.github.io/tetis/?utm_source=meta'

test('normalizeEmail trims the spaces and lowercases', () => {
  assert.equal(normalizeEmail('  Ana.Souza@Example.COM '), 'ana.souza@example.com')
})

test('isValidEmail accepts common addresses', () => {
  for (const email of ['ana@example.com', 'ana.souza+tetis@br.example.org', 'a@example.io']) {
    assert.equal(isValidEmail(email), true, email)
  }
})

test('isValidEmail rejects broken addresses', () => {
  const broken = ['', 'ana', 'ana@', '@example.com', 'ana@example', 'ana @example.com', 'ana@example.c', 'ana@example..com', 'ana@-example.com', 'ana@example.com,', `${'a'.repeat(250)}@b.com`]
  for (const email of broken) assert.equal(isValidEmail(email), false, email)
})

test('readCampaign keeps the UTM, the click ids and the site the visitor came from', () => {
  const campaign = readCampaign(
    '?utm_source=meta&utm_medium=paid&utm_campaign=lancamento&utm_content=video1&utm_term=italiano&fbclid=abc&gclid=xyz&outro=1',
    'https://l.instagram.com/some/path'
  )
  assert.deepEqual(campaign, {
    utm_source: 'meta',
    utm_medium: 'paid',
    utm_campaign: 'lancamento',
    utm_content: 'video1',
    utm_term: 'italiano',
    fbclid: 'abc',
    gclid: 'xyz',
    referrer_site: 'l.instagram.com',
  })
})

test('readCampaign without parameters or referrer is empty', () => {
  assert.deepEqual(readCampaign('', ''), {})
})

test('readCampaign ignores a referrer that is not a URL', () => {
  assert.deepEqual(readCampaign('?utm_source=google', 'not a url'), { utm_source: 'google' })
})

test('buildSignupBatch merges the visit into the email and records the signup with the campaign', () => {
  const payload = buildSignupBatch({
    email: 'ana@example.com',
    language: 'italiano',
    campaign: { utm_source: 'meta', utm_campaign: 'lancamento' },
    pageUrl: PAGE,
    anonId: 'visita-1',
    now: NOW,
  })
  assert.equal(payload.api_key, POSTHOG.key)
  const [identify, signup] = payload.batch
  assert.equal(identify.event, '$identify')
  assert.equal(identify.distinct_id, 'ana@example.com')
  assert.equal(identify.timestamp, '2026-12-21T15:00:00.000Z')
  assert.equal(identify.properties.$anon_distinct_id, 'visita-1')
  assert.deepEqual(identify.properties.$set, { email: 'ana@example.com', idioma_interesse: 'italiano' })
  assert.deepEqual(identify.properties.$set_once, {
    entrou_na_lista_em: '2026-12-21T15:00:00.000Z',
    primeira_origem: 'meta',
    primeira_campanha: 'lancamento',
  })
  assert.equal(signup.event, 'lista_espera_entrou')
  assert.equal(signup.distinct_id, 'ana@example.com')
  assert.equal(signup.properties.idioma, 'italiano')
  assert.equal(signup.properties.utm_source, 'meta')
  assert.equal(signup.properties.utm_campaign, 'lancamento')
  assert.equal(signup.properties.$current_url, PAGE)
})

test('buildSignupBatch without a campaign or a visit id says the visitor came straight', () => {
  const payload = buildSignupBatch({ email: 'ana@example.com', language: 'frances', campaign: {}, pageUrl: PAGE, anonId: null, now: NOW })
  const [identify] = payload.batch
  assert.equal('$anon_distinct_id' in identify.properties, false)
  assert.deepEqual(identify.properties.$set_once, { entrou_na_lista_em: '2026-12-21T15:00:00.000Z', primeira_origem: 'direto' })
})

test('sendSignup posts the batch as plain text, so the browser skips the preflight, and answers true on success', async () => {
  const calls = []
  const ok = await sendSignup({ batch: [] }, async (url, init) => {
    calls.push({ url, init })
    return { ok: true, status: 200 }
  })
  assert.equal(ok, true)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://eu.i.posthog.com/batch/')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.headers['Content-Type'], 'text/plain;charset=UTF-8')
  assert.deepEqual(JSON.parse(calls[0].init.body), { batch: [] })
})

test('sendSignup answers false when PostHog answers with an error', async () => {
  assert.equal(await sendSignup({}, async () => ({ ok: false, status: 503 })), false)
})

test('sendSignup answers false when the request is blocked', async () => {
  assert.equal(
    await sendSignup({}, async () => {
      throw new TypeError('Failed to fetch')
    }),
    false
  )
})

test('mailtoFallback writes the email with the address and the language already filled in', () => {
  const link = mailtoFallback({ to: 'contato@example.com', email: 'ana@example.com', languageLabel: 'Italiano' })
  const url = new URL(link)
  assert.equal(url.protocol, 'mailto:')
  assert.equal(url.pathname, 'contato@example.com')
  assert.equal(url.searchParams.get('subject'), 'Lista de espera da Tétis')
  assert.match(url.searchParams.get('body'), /ana@example\.com/)
  assert.match(url.searchParams.get('body'), /Italiano/)
})
