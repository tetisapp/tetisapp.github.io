export const POSTHOG = Object.freeze({
  key: 'phc_C4E39TjRjxxwpJ5ubRRemwsAMbsgbAaFXLPiyXNoVcfh',
  host: 'https://eu.i.posthog.com',
})

const CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid']
const EMAIL_PATTERN = /^[^\s@,<>]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i
const MAX_EMAIL_LENGTH = 254
const SEND_TIMEOUT_MS = 10000

export const normalizeEmail = (raw) => raw.trim().toLowerCase()

export const isValidEmail = (email) => email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email)

export function siteOf(referrer) {
  if (!referrer) return null
  try {
    return new URL(referrer).hostname || null
  } catch {
    return null
  }
}

/** The ad that brought the visitor: UTM tags, the Meta and Google click ids, and the site that linked here */
export function readCampaign(search, referrer) {
  const params = new URLSearchParams(search)
  const campaign = {}
  for (const key of CAMPAIGN_KEYS) {
    const value = params.get(key)
    if (value) campaign[key] = value
  }
  const site = siteOf(referrer)
  if (site) campaign.referrer_site = site
  return campaign
}

/**
 * The signup as one PostHog batch: `$identify` turns the visit into the person whose id is the email (the same email
 * twice stays one person), and `lista_espera_entrou` records the signup with the ad that brought it.
 */
export function buildSignupBatch({ email, language, campaign, pageUrl, anonId, now }) {
  const at = now.toISOString()
  const firstTouch = { entrou_na_lista_em: at, primeira_origem: campaign.utm_source ?? campaign.referrer_site ?? 'direto' }
  if (campaign.utm_campaign) firstTouch.primeira_campanha = campaign.utm_campaign
  const identify = {
    event: '$identify',
    distinct_id: email,
    timestamp: at,
    properties: { $set: { email, idioma_interesse: language }, $set_once: firstTouch, $lib: 'tetis-landing' },
  }
  if (anonId) identify.properties.$anon_distinct_id = anonId
  const signup = {
    event: 'lista_espera_entrou',
    distinct_id: email,
    timestamp: at,
    properties: { ...campaign, idioma: language, $current_url: pageUrl, $lib: 'tetis-landing' },
  }
  return { api_key: POSTHOG.key, batch: [identify, signup] }
}

const timeoutSignal = () =>
  typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(SEND_TIMEOUT_MS) : undefined

/** True only when PostHog took the batch; a blocker, a dead network or an error answer all give false */
export async function sendSignup(payload, fetchImpl = (...args) => fetch(...args)) {
  try {
    const response = await fetchImpl(`${POSTHOG.host}/batch/`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      signal: timeoutSignal(),
    })
    return response.ok
  } catch {
    return false
  }
}

export function mailtoFallback({ to, email, languageLabel }) {
  const subject = 'Lista de espera da Tétis'
  const body = `Quero entrar na lista de espera da Tétis.\n\nMeu e-mail: ${email}\nIdioma: ${languageLabel}`
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
