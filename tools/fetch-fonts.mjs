import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const CSS_URL =
  'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600..700;1,9..144,500..600&family=Lexend:wght@300..700&display=swap'
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
const OUT_DIR = new URL('../assets/fonts/', import.meta.url)
const KEEP_SUBSETS = new Set(['latin'])

const css = await (await fetch(CSS_URL, { headers: { 'User-Agent': USER_AGENT } })).text()
const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*{[^}]+})/g)]

await mkdir(OUT_DIR, { recursive: true })
const faces = []
for (const [, subset, block] of blocks) {
  if (!KEEP_SUBSETS.has(subset)) continue
  const url = block.match(/url\((https:[^)]+\.woff2)\)/)[1]
  const family = block.match(/font-family:\s*'([^']+)'/)[1]
  const style = block.match(/font-style:\s*(\w+)/)[1]
  const name = `${family.toLowerCase()}-${style}-${createHash('sha1').update(url).digest('hex').slice(0, 6)}.woff2`
  const bytes = Buffer.from(await (await fetch(url)).arrayBuffer())
  await writeFile(new URL(name, OUT_DIR), bytes)
  faces.push(block.replace(url, `../fonts/${name}`))
  console.log(`${name} ${(bytes.length / 1024).toFixed(1)} KB`)
}

await writeFile(new URL('../assets/css/fonts.css', import.meta.url), `${faces.join('\n')}\n`)
