import { languageFrom, stories, storyLine } from './stories.js'
import { buildSignupBatch, isValidEmail, mailtoFallback, normalizeEmail, readCampaign, sendSignup } from './waitlist.js'
import { beaconSend, createTracker, pageviewProperties, shouldTrack, uuidv7 } from './analytics.js'

const CONTACT = 'henriquemoreiradesouza4@gmail.com'
const LANGUAGE_LABELS = {
  italiano: 'Italiano',
  ingles: 'Inglês',
  espanhol: 'Espanhol',
  frances: 'Francês',
  nao_informado: 'Ainda não escolhi',
}
const MAX_DEPTH_METERS = 4000
const ZONES = [
  [0, 'Superfície'],
  [20, 'Recife'],
  [200, 'Mar aberto'],
  [1000, 'Penumbra'],
  [2000, 'Meia-noite'],
  [3600, 'Abismo'],
]
const SENTENCE_MS = 2800
const STORY_SECONDS = 48

document.documentElement.classList.add('js')

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const pageUrl = location.origin + location.pathname
const campaign = readCampaign(location.search, document.referrer)
const anonId = uuidv7()
const sessionId = uuidv7()
const live = shouldTrack(location)

const tracker = createTracker({
  anonId,
  base: { ...campaign, $session_id: sessionId, $current_url: pageUrl, $lib: 'tetis-landing', $process_person_profile: false },
  send: live ? beaconSend : () => {},
})

/** On a copy opened from disk the signup never reaches PostHog: ?simular=falha shows the failure path */
const submit = live
  ? sendSignup
  : () => new Promise((resolve) => setTimeout(() => resolve(new URLSearchParams(location.search).get('simular') !== 'falha'), 700))

function trackVisit() {
  const startedAt = performance.now()
  let deepest = 0
  tracker.capture(
    '$pageview',
    pageviewProperties({
      url: pageUrl,
      referrer: document.referrer,
      screen: { width: screen.width, height: screen.height },
      viewport: { width: innerWidth, height: innerHeight },
      campaign,
      sessionId,
    })
  )
  addEventListener('scroll', () => (deepest = Math.max(deepest, scrollProgress())), { passive: true })
  addEventListener(
    'pagehide',
    () =>
      tracker.capture('$pageleave', {
        rolagem_maxima: Math.round(deepest * 100),
        segundos_na_pagina: Math.round((performance.now() - startedAt) / 1000),
      }),
    { once: true }
  )
  document.querySelectorAll('[data-evento]').forEach((link) =>
    link.addEventListener('click', () => tracker.capture(link.dataset.evento, { local: link.dataset.local }))
  )
  document.querySelectorAll('details[data-pergunta]').forEach((item) =>
    item.addEventListener('toggle', () => item.open && tracker.capture('lp_faq_aberta', { pergunta: item.dataset.pergunta }))
  )
}

const scrollProgress = () => {
  const room = document.documentElement.scrollHeight - innerHeight
  return room > 0 ? Math.min(1, Math.max(0, scrollY / room)) : 0
}

function watchHeader() {
  const header = document.querySelector('[data-cabecalho]')
  const update = () => header.classList.toggle('rolou', scrollY > 8)
  update()
  addEventListener('scroll', update, { passive: true })
}

function watchDepth() {
  const gauge = document.querySelector('[data-medidor]')
  const dot = gauge.querySelector('[data-medidor-ponto]')
  const meters = gauge.querySelector('[data-medidor-metros]')
  const zone = gauge.querySelector('[data-medidor-zona]')
  let queued = false
  const draw = () => {
    queued = false
    const progress = scrollProgress()
    const depth = Math.round(MAX_DEPTH_METERS * progress ** 1.7)
    dot.style.top = `${progress * 100}%`
    meters.textContent = `${depth.toLocaleString('pt-BR')} m`
    zone.textContent = ZONES.filter(([from]) => depth >= from).pop()[1]
  }
  draw()
  addEventListener(
    'scroll',
    () => {
      if (queued) return
      queued = true
      requestAnimationFrame(draw)
    },
    { passive: true }
  )
}

function revealOnScroll() {
  const items = document.querySelectorAll('[data-revelar]')
  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('visivel'))
    return
  }
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('visivel')
        observer.unobserve(entry.target)
      }),
    { rootMargin: '0px 0px -8% 0px', threshold: 0.15 }
  )
  items.forEach((item, i) => {
    item.style.setProperty('--atraso', `${(i % 4) * 90}ms`)
    observer.observe(item)
  })
}

/** The creatures arrive as pictures; near the screen they become inline SVG so they can draw themselves in light */
function lightCreatures() {
  if (reduceMotion || !('IntersectionObserver' in window)) return
  const slots = document.querySelectorAll('[data-criatura]')
  const light = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting || !entry.target.querySelector('svg')) return
        entry.target.classList.add('aceso')
        light.unobserve(entry.target)
      }),
    { threshold: 0.45 }
  )
  const load = new IntersectionObserver(
    (entries) =>
      entries.forEach(async (entry) => {
        if (!entry.isIntersecting) return
        load.unobserve(entry.target)
        try {
          const response = await fetch(`assets/img/criaturas/${entry.target.dataset.criatura}.svg`)
          if (!response.ok) return
          entry.target.innerHTML = (await response.text()).replace(/<svg xmlns="[^"]+" /, '<svg ')
          requestAnimationFrame(() => light.observe(entry.target))
        } catch {
          /* the picture stays */
        }
      }),
    { rootMargin: '400px 0px' }
  )
  slots.forEach((slot) => load.observe(slot))
}

/** The phone plays the story: the current sentence lights up and the study card shows it, translation last */
function playStory() {
  const sentences = [...document.querySelectorAll('[data-texto] > span')]
  const bars = document.querySelector('[data-barras]')
  const time = document.querySelector('[data-tempo]')
  const progress = document.querySelector('[data-progresso]')
  const card = document.querySelector('[data-frase]')
  const italian = card.querySelector('[data-frase-it]')
  const portuguese = card.querySelector('[data-frase-pt]')
  const heights = Array.from({ length: 34 }, (_, i) => 0.3 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)))
  bars.innerHTML = heights.map((h) => `<i style="--h:${h.toFixed(2)}"></i>`).join('')
  const barList = [...bars.children]
  let current = sentences.findIndex((sentence) => sentence.classList.contains('agora'))
  let timers = []

  const show = (index) => {
    sentences.forEach((sentence, i) => {
      sentence.classList.toggle('agora', i === index)
      sentence.classList.toggle('lido', i < index)
    })
    timers.forEach(clearTimeout)
    timers = []
    const share = (index + 0.6) / sentences.length
    barList.forEach((bar, i) => bar.classList.toggle('tocado', i / barList.length < share))
    const seconds = Math.round(share * STORY_SECONDS)
    time.textContent = `0:${String(seconds).padStart(2, '0')}`
    progress.style.width = `${Math.round(20 + share * 70)}%`
    if (reduceMotion) {
      italian.textContent = sentences[index].textContent
      portuguese.textContent = sentences[index].dataset.pt
      return
    }
    card.classList.add('trocando', 'escondida')
    timers.push(
      setTimeout(() => {
        italian.textContent = sentences[index].textContent
        portuguese.textContent = sentences[index].dataset.pt
        card.classList.remove('trocando')
      }, 300),
      setTimeout(() => card.classList.remove('escondida'), 1300)
    )
  }

  show(current)
  if (reduceMotion) return

  let loop = null
  const start = () => {
    if (loop) return
    loop = setInterval(() => {
      current = (current + 1) % sentences.length
      show(current)
    }, SENTENCE_MS)
  }
  const stop = () => {
    clearInterval(loop)
    loop = null
    timers.forEach(clearTimeout)
    timers = []
  }
  const stage = document.querySelector('.palco')
  let onScreen = true
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      if (onScreen && !document.hidden) start()
      else stop()
    }).observe(stage)
  } else {
    start()
  }
  document.addEventListener('visibilitychange', () => (document.hidden || !onScreen ? stop() : start()))
}

function wireSample() {
  const sample = document.querySelector('.amostra')
  const choices = [...sample.querySelectorAll('[data-idioma]')]
  const selects = [...document.querySelectorAll('select[name="idioma"]')]
  const title = sample.querySelector('[data-historia]')
  const original = sample.querySelector('[data-original]')
  const translation = sample.querySelector('#traducao')
  const translate = sample.querySelector('[aria-controls="traducao"]')
  const play = sample.querySelector('.ouvir')
  const warning = sample.querySelector('.aviso-audio')
  const next = sample.querySelector('[data-avancar]')
  const previous = sample.querySelector('[data-voltar]')
  const synth = window.speechSynthesis
  const canSpeak = Boolean(synth && window.SpeechSynthesisUtterance)
  const morning = [...document.querySelectorAll('[data-texto] > span')]
  const morningTitle = document.querySelector('.cartao .titulo')
  const italianTitle = morningTitle.textContent
  const italian = morning.map((line) => line.textContent)
  let selected = languageFrom(location.search)
  let index = 0
  let utterance = null

  function stop() {
    if (utterance) {
      utterance = null
      synth.cancel()
    }
    play.classList.remove('tocando')
    play.setAttribute('aria-label', 'Ouvir frase com a voz do dispositivo')
  }

  function speak() {
    if (utterance) return stop()
    warning.hidden = true
    const voice = new SpeechSynthesisUtterance(original.textContent)
    voice.lang = original.lang
    voice.rate = 0.88
    voice.onend = () => {
      if (utterance === voice) stop()
    }
    voice.onerror = () => {
      if (utterance !== voice) return
      stop()
      warning.hidden = false
    }
    utterance = voice
    play.classList.add('tocando')
    play.setAttribute('aria-label', 'Parar áudio')
    try {
      synth.speak(voice)
    } catch {
      stop()
      warning.hidden = false
    }
  }

  function revealTranslation(show) {
    translation.hidden = !show
    translate.setAttribute('aria-expanded', String(show))
    translate.textContent = show ? 'Ocultar tradução' : 'Ver tradução'
  }

  function renderLine() {
    stop()
    const line = storyLine(selected, index)
    title.textContent = line.title
    title.lang = original.lang = line.locale
    original.textContent = line.text
    translation.textContent = line.translation
    sample.querySelector('.etapa').textContent = `A1 · Frase ${index + 1} de ${line.total}`
    previous.disabled = index === 0
    const isLast = index + 1 === line.total
    next.classList.toggle('reiniciar', isLast)
    next.setAttribute('aria-label', isLast ? 'Recomeçar história' : 'Próxima frase')
    warning.hidden = canSpeak
    revealTranslation(false)
  }

  function choose(value) {
    selected = value
    selects.forEach((select) => { select.value = selected })
    choices.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.idioma === selected))
    })
    document.querySelector('[data-idioma-titulo]').textContent = selected ? LANGUAGE_LABELS[selected].toLowerCase() : 'idiomas'
    const story = stories[selected || 'italiano']
    morningTitle.textContent = story.morningTitle || italianTitle
    morning.forEach((sentence, i) => { sentence.textContent = (story.morning || italian)[i] })
    document.querySelector('[data-frase-it]').textContent = morning.find((sentence) => sentence.classList.contains('agora')).textContent
    renderLine()
  }

  choices.forEach((button) => button.addEventListener('click', () => {
    choose(button.dataset.idioma)
    tracker.capture('lp_idioma_escolhido', { idioma: selected })
  }))
  selects.forEach((select) => select.addEventListener('change', () => choose(select.value)))
  translate.addEventListener('click', () => revealTranslation(translation.hidden))
  if (!canSpeak) sample.querySelector('#escolha').textContent = 'Qual idioma você quer ler?'
  play.hidden = !canSpeak
  play.addEventListener('click', speak)
  previous.addEventListener('click', () => {
    index -= 1
    renderLine()
  })
  next.addEventListener('click', () => {
    index = (index + 1) % storyLine(selected, index).total
    renderLine()
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })
  choose(selected)
  sample.hidden = false
  sample.parentElement.classList.add('interativa')
}

function fieldsOf(form) {
  return {
    email: form.elements.namedItem('email'),
    language: form.elements.namedItem('idioma'),
    trap: form.elements.namedItem('empresa'),
    button: form.querySelector('button[type="submit"]'),
    error: form.querySelector('.lista-erro'),
  }
}

function showError(form, html) {
  const { error } = fieldsOf(form)
  error.innerHTML = html
  error.hidden = false
}

function clearError(form) {
  const { email, error } = fieldsOf(form)
  error.hidden = true
  email.removeAttribute('aria-invalid')
}

function showSuccess(email) {
  document.querySelectorAll('[data-lista]').forEach((form) => {
    const box = document.createElement('div')
    box.className = 'lista-ok'
    box.setAttribute('role', 'status')
    box.innerHTML = `<h3>Pronto, você está na lista.</h3><p>Quando o app abrir, o aviso chega em <strong></strong>.</p><button class="botao" type="button" data-compartilhar>Chamar alguém para mergulhar junto</button>`
    box.querySelector('strong').textContent = email
    form.replaceChildren(box)
    box.querySelector('[data-compartilhar]').addEventListener('click', () => share(box))
  })
}

async function share(box) {
  const language = document.querySelector('[data-idioma][aria-pressed="true"]')?.dataset.idioma
  const url = language ? `${pageUrl}?idioma=${language}` : pageUrl
  const text = 'Achei um app para aprender idiomas ouvindo histórias. 15 minutos por dia, grátis.'
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Tétis', text, url })
      tracker.capture('lp_compartilhou', { metodo: 'share' })
      return
    }
    await navigator.clipboard.writeText(`${text} ${url}`)
    box.querySelector('[data-compartilhar]').textContent = 'Link copiado'
    tracker.capture('lp_compartilhou', { metodo: 'copiar' })
  } catch {
    /* the person closed the share sheet */
  }
}

function setSending(busy) {
  document.querySelectorAll('[data-lista] button[type="submit"]').forEach((button) => {
    button.disabled = busy
    button.setAttribute('aria-busy', String(busy))
  })
}

function wireForm(form) {
  const { email, language, trap, button } = fieldsOf(form)
  const place = form.dataset.lista
  let started = false

  email.addEventListener('focus', () => {
    if (started) return
    started = true
    tracker.capture('lp_formulario_iniciado', { local: place })
  })
  email.addEventListener('input', () => clearError(form))

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (button.getAttribute('aria-busy') === 'true') return
    const address = normalizeEmail(email.value)
    const choice = language.value || 'nao_informado'

    if (trap.value) {
      showSuccess(address)
      return
    }
    if (!isValidEmail(address)) {
      email.setAttribute('aria-invalid', 'true')
      showError(form, 'Confira o e-mail e tente novamente.')
      email.focus()
      tracker.capture('lp_formulario_erro', { motivo: 'email_invalido', local: place })
      return
    }

    clearError(form)
    setSending(true)
    const payload = buildSignupBatch({ email: address, language: choice, campaign, pageUrl, anonId, now: new Date() })
    const stored = await submit(payload)
    setSending(false)

    if (stored) {
      showSuccess(address)
      return
    }
    const mail = mailtoFallback({ to: CONTACT, email: address, languageLabel: LANGUAGE_LABELS[choice] })
    showError(
      form,
      `Não foi possível salvar seu e-mail. Tente de novo ou <a href="${mail}">mande por e-mail</a>.`
    )
    tracker.capture('lp_formulario_erro', { motivo: 'envio_falhou', local: place })
  })
  form.classList.add('pronta')
}

document.querySelectorAll('[data-lista]').forEach(wireForm)
watchHeader()
watchDepth()
revealOnScroll()
lightCreatures()
wireSample()
playStory()
trackVisit()
