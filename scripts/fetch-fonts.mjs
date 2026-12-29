#!/usr/bin/env node
/**
 * Build a small, self-hosted font kit for the site.
 *
 * - Latin display/UI faces come from Google Fonts (latin subset only).
 * - Chinese text is subset to exactly the glyphs used by the page, split into
 *   unicode-range chunks so every weight stays lightweight and fully offline.
 *
 * Usage: npm run fetch:fonts
 */
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FONTS_DIR = resolve(ROOT, 'src/assets/fonts')
const GENERATED_CSS = resolve(FONTS_DIR, 'fonts.generated.css')
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const CHUNK_SIZE = 260
const PRINTABLE_ASCII = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join('')

async function fetchText(url) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
  if (!response.ok) throw new Error(`Font CSS request failed (${response.status}): ${url}`)
  return response.text()
}

async function fetchBuffer(url) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
  if (!response.ok) throw new Error(`Font download failed (${response.status}): ${url}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  const signature = buffer.subarray(0, 4).toString('ascii')
  if (signature !== 'wOF2') throw new Error(`Unexpected font payload (${signature}) from ${url}`)
  return buffer
}

function parseFontFaces(css) {
  const faces = []
  for (const block of css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)) {
    const body = block[1]
    const value = (prop) =>
      body.match(new RegExp(`${prop}:\\s*([^;]+);`))?.[1]?.trim().replace(/^['"]|['"]$/g, '')
    const url = body.match(/src:\s*url\(([^)]+)\)/)?.[1]?.trim()
    if (!url) continue
    faces.push({
      url,
      style: value('font-style') || 'normal',
      weight: value('font-weight') || '400',
      unicodeRange: body.match(/unicode-range:\s*([^;]+);/)?.[1]?.trim() || ''
    })
  }
  return faces
}

async function collectCharacters() {
  const files = ['index.html']
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) await walk(full)
      else if (['.js', '.html'].includes(extname(entry.name))) files.push(full)
    }
  }
  await walk(resolve(ROOT, 'src'))

  const chars = new Set(PRINTABLE_ASCII)
  for (const file of files) {
    const text = await readFile(file, 'utf8')
    for (const char of text) {
      if (/\s/.test(char)) continue
      if (char.codePointAt(0) > 0x7e) chars.add(char)
    }
  }
  // Extra safety glyphs for generated copy and numbers.
  for (const char of '年月日周一二三四五六七八九十百千万次天个分秒占比活跃贡献最长连续单日峰值月度分布一周节奏观测手记档案仓库坐标禾明代码地貌') {
    chars.add(char)
  }
  return [...chars]
}

async function fetchLatin({ familyQuery, familyName, slug, style, weight, selectIndex }) {
  const css = await fetchText(
    `https://fonts.googleapis.com/css2?family=${familyQuery}&display=swap`
  )
  const faces = parseFontFaces(css).filter((face) => {
    if (face.style !== style) return false
    return /U\+0000-00FF/.test(face.unicodeRange)
  })
  const face = faces[selectIndex ?? 0]
  if (!face) throw new Error(`Could not find latin subset for ${familyName}`)
  const filename = `${slug}.woff2`
  const buffer = await fetchBuffer(face.url)
  await writeFile(resolve(FONTS_DIR, filename), buffer)
  console.log(`  ${filename.padEnd(34)} ${(buffer.length / 1024).toFixed(1)} KB`)
  return `@font-face {
  font-family: '${familyName}';
  font-style: ${face.style};
  font-weight: ${face.weight};
  font-display: swap;
  src: url('./${filename}') format('woff2');
  unicode-range: ${face.unicodeRange};
}`
}

async function fetchChinese({ familyParam, familyName, weight, slug, chunks }) {
  const rules = []
  for (let index = 0; index < chunks.length; index++) {
    const text = chunks[index]
    const css = await fetchText(
      `https://fonts.googleapis.com/css2?family=${familyParam}:wght@${weight}&text=${encodeURIComponent(
        text
      )}&display=swap`
    )
    const faces = parseFontFaces(css)
    if (!faces.length) throw new Error(`No @font-face returned for ${familyName} ${weight}`)
    for (let part = 0; part < faces.length; part++) {
      const face = faces[part]
      const filename = `${slug}${chunks.length > 1 ? `-${index + 1}` : ''}${
        faces.length > 1 ? `-${part + 1}` : ''
      }.woff2`
      const buffer = await fetchBuffer(face.url)
      await writeFile(resolve(FONTS_DIR, filename), buffer)
      console.log(`  ${filename.padEnd(34)} ${(buffer.length / 1024).toFixed(1)} KB`)
      rules.push(`@font-face {
  font-family: '${familyName}';
  font-style: ${face.style};
  font-weight: ${weight};
  font-display: swap;
  src: url('./${filename}') format('woff2');${face.unicodeRange ? `\n  unicode-range: ${face.unicodeRange};` : ''}
}`)
    }
  }
  return rules.join('\n')
}

async function main() {
  await mkdir(FONTS_DIR, { recursive: true })
  for (const name of await readdir(FONTS_DIR)) {
    if (name.endsWith('.woff2') || name.endsWith('.css')) await unlink(resolve(FONTS_DIR, name))
  }

  const characters = await collectCharacters()
  const chunks = []
  // ASCII travels with the first chunk; subsequent chunks carry the remaining
  // CJK / punctuation glyphs.
  for (let index = 0; index < characters.length; index += CHUNK_SIZE) {
    chunks.push(characters.slice(index, index + CHUNK_SIZE).join(''))
  }
  console.log(`Subsetting ${characters.length} characters into ${chunks.length} chunk(s).`)

  const rules = []
  console.log('Latin faces:')
  rules.push(
    await fetchLatin({
      familyQuery: 'Instrument+Serif:ital@0;1',
      familyName: 'Instrument Serif',
      slug: 'InstrumentSerif-Regular',
      style: 'normal',
      weight: '400'
    })
  )
  rules.push(
    await fetchLatin({
      familyQuery: 'Instrument+Serif:ital@0;1',
      familyName: 'Instrument Serif',
      slug: 'InstrumentSerif-Italic',
      style: 'italic',
      weight: '400'
    })
  )
  rules.push(
    await fetchLatin({
      familyQuery: 'Space+Grotesk:wght@400..700',
      familyName: 'Space Grotesk',
      slug: 'SpaceGrotesk-Variable',
      style: 'normal',
      weight: '400 700'
    })
  )
  rules.push(
    await fetchLatin({
      familyQuery: 'JetBrains+Mono:wght@400..600',
      familyName: 'JetBrains Mono',
      slug: 'JetBrainsMono-Variable',
      style: 'normal',
      weight: '400 600'
    })
  )

  console.log('Chinese faces:')
  rules.push(
    await fetchChinese({
      familyParam: 'Noto+Serif+SC',
      familyName: 'Noto Serif SC',
      weight: '900',
      slug: 'NotoSerifSC-900',
      chunks
    })
  )
  for (const weight of ['400', '500', '600']) {
    rules.push(
      await fetchChinese({
        familyParam: 'Noto+Sans+SC',
        familyName: 'Noto Sans SC',
        weight,
        slug: `NotoSansSC-${weight}`,
        chunks
      })
    )
  }

  const header = `/* Generated by scripts/fetch-fonts.mjs — do not edit by hand.\n   Fonts: Instrument Serif, Space Grotesk, JetBrains Mono, Noto Serif SC, Noto Sans SC (SIL Open Font License 1.1). */\n\n`
  await writeFile(GENERATED_CSS, `${header}${rules.join('\n\n')}\n`)
  console.log(`Wrote ${GENERATED_CSS}`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
