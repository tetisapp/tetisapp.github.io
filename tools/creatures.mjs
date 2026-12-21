// Draws the app's sea creatures as SVG for the page, with the same layers the app uses (src/components/ui/Creature.tsx).
// Usage: git -C <app repo> show origin/staging:src/lib/creatures/drawings.ts > drawings.ts && node tools/creatures.mjs drawings.ts
import { readFile, writeFile } from 'node:fs/promises'

const SIZE = 160
const GLOW_REACH = 3.4
const POINT_CORE = 0.9
const CORE = '#EAF8F5'
const DEPTH_COLOR = { A1: '#9DEFE2', A2: '#55D6C6', B1: '#2DAAC3', B2: '#2D7CBD' }

const PICKS = [
  { index: 0, slug: 'estrela-do-mar', depth: 'A1' },
  { index: 3, slug: 'tartaruga', depth: 'A2' },
  { index: 8, slug: 'polvo', depth: 'B1' },
  { index: 11, slug: 'nautilo', depth: 'B2' },
  { index: 14, slug: 'peixe-lanterna', depth: 'B2' },
]

const source = await readFile(process.argv[2], 'utf8')
const body = source.slice(source.indexOf('= [') + 2).trim().replace(/,\s*]$/, ']')
const drawings = JSON.parse(body)

const px = (value) => +((value * 100) / SIZE).toFixed(3)

function bleedOf(drawing) {
  const past = drawing.points.map(([x, y, weight]) => {
    const reach = weight * GLOW_REACH
    return Math.max(reach - x, x + reach - 100, reach - y, y + reach - 100)
  })
  return Math.ceil(Math.max(0, ...past))
}

// The page draws each stroke in on reveal with stroke-dashoffset, so every shape carries its own length in --len:
// paths use pathLength="1", circles and lines get their real length because Safari ignores pathLength on them.
function shapes(list, cls) {
  return list
    .map((shape) => {
      if ('path' in shape) {
        return `<path class="${cls}" pathLength="1" style="--len:1" d="${shape.path}"${shape.open ? ' fill="none"' : ''}/>`
      }
      const [cx, cy, r] = shape.circle
      const len = +(2 * Math.PI * r).toFixed(2)
      return `<circle class="${cls}" style="--len:${len}" cx="${cx}" cy="${cy}" r="${r}"${shape.ring ? ' fill="none"' : ' stroke="none"'}/>`
    })
    .join('')
}

function svgOf({ index, slug, depth }) {
  const drawing = drawings[index]
  const glow = DEPTH_COLOR[depth]
  const bleed = bleedOf(drawing)
  const box = `${-bleed} ${-bleed} ${100 + 2 * bleed} ${100 + 2 * bleed}`
  const halo = `halo-${slug}`
  const lines = drawing.lines
    .map(([a, b]) => {
      const [x1, y1] = drawing.points[a]
      const [x2, y2] = drawing.points[b]
      const len = +Math.hypot(x2 - x1, y2 - y1).toFixed(2)
      return `<line class="cr-line" style="--len:${len}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`
    })
    .join('')
  const points = drawing.points
    .map(
      ([x, y, weight], i) =>
        `<g class="cr-point" style="--i:${i}"><circle cx="${x}" cy="${y}" r="${+(weight * GLOW_REACH).toFixed(2)}" fill="url(#${halo})"/><circle cx="${x}" cy="${y}" r="${+(weight * POINT_CORE).toFixed(2)}" fill="${CORE}"/></g>`
    )
    .join('')

  return `<svg class="criatura" viewBox="${box}" style="--glow:${glow}" aria-hidden="true" focusable="false"><defs><radialGradient id="${halo}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${glow}" stop-opacity=".9"/><stop offset=".35" stop-color="${glow}" stop-opacity=".35"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><g fill="none" stroke="${glow}" stroke-width="${px(6)}" stroke-opacity=".1" stroke-linejoin="round" stroke-linecap="round">${shapes(drawing.art, 'cr-art')}</g><g fill="none" stroke="${glow}" stroke-width="${px(3.2)}" stroke-opacity=".22" stroke-linejoin="round" stroke-linecap="round">${shapes(drawing.art, 'cr-art')}</g><g fill="${glow}" fill-opacity=".07" stroke="${glow}" stroke-width="${px(1.4)}" stroke-linejoin="round" stroke-linecap="round">${shapes(drawing.art, 'cr-art')}</g><g fill="${glow}" stroke="${glow}" stroke-width="${px(0.9)}" opacity=".72" stroke-linecap="round">${shapes(drawing.detail, 'cr-detail')}</g><g stroke="${glow}" stroke-opacity=".62" stroke-width="${px(1)}" stroke-linecap="round" opacity=".7">${lines}</g>${points}</svg>`
}

for (const pick of PICKS) {
  const svg = svgOf(pick)
  await writeFile(new URL(`../assets/img/criaturas/${pick.slug}.svg`, import.meta.url), svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
  console.log(`${pick.slug}: ${(svg.length / 1024).toFixed(1)} KB`)
}
