#!/usr/bin/env node
/**
 * Sync omnifj's public GitHub contribution calendar and repository metadata.
 *
 * Usage: npm run sync
 *
 * GitHub's profile contribution calendar is available as public HTML at
 * https://github.com/users/<login>/contributions and accepts from/to params.
 * This script intentionally writes a static snapshot so the site is fast,
 * deterministic, and works without a GitHub token at runtime.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const LOGIN = 'omnifj'
const YEARS = [2024, 2025, 2026]
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))

async function request(url, { attempts = 3, binary = false } = {}) {
  let lastError
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: binary ? '*/*' : 'text/html,application/json;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.8'
        },
        redirect: 'follow'
      })
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} for ${url}`)
      }
      return binary ? Buffer.from(await response.arrayBuffer()) : await response.text()
    } catch (error) {
      lastError = error
      if (attempt < attempts) await sleep(700 * attempt)
    }
  }
  throw lastError
}

function decodeEntities(text) {
  return text
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&nbsp;', ' ')
}

function parseCount(text) {
  const match = text.match(/([\d,]+|No)\+? contributions? on/)
  if (!match) return 0
  return match[1] === 'No' ? 0 : Number(match[1].replaceAll(',', ''))
}

function parseContributionHtml(html) {
  const tooltips = new Map()
  for (const match of html.matchAll(
    /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g
  )) {
    tooltips.set(match[1], decodeEntities(match[2].replace(/<[^>]+>/g, '')).trim())
  }

  const days = []
  for (const match of html.matchAll(/<td\b[^>]*\bdata-date="([^"]+)"[^>]*>/g)) {
    const tag = match[0]
    const date = match[1]
    const level = Number(tag.match(/\bdata-level="([^"]+)"/)?.[1] ?? 0)
    const id = tag.match(/\bid="([^"]+)"/)?.[1]
    const tooltip = tooltips.get(id) ?? ''
    let count = parseCount(tooltip)
    if (count === 0 && level > 0) {
      // Activity exists even if GitHub omits an exact public count.
      count = 1
    }
    days.push({ date, count })
  }

  days.sort((a, b) => a.date.localeCompare(b.date))
  if (!days.length) throw new Error('No contribution days found in GitHub response')

  return days
}

function assertContinuous(days, label) {
  for (let i = 1; i < days.length; i++) {
    const previous = new Date(`${days[i - 1].date}T00:00:00Z`)
    const current = new Date(`${days[i].date}T00:00:00Z`)
    const diff = Math.round((current - previous) / 86_400_000)
    if (diff !== 1) {
      throw new Error(`${label}: gap of ${diff} days before ${days[i].date}`)
    }
  }
}

function headingTotal(html) {
  const heading = html.match(/<h2[^>]*id="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>/)?.[1]
  if (!heading) return null
  const plain = decodeEntities(heading.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
  const numeric = plain.match(/([\d,]+)\s+contributions?/i)?.[1]
  return numeric ? Number(numeric.replaceAll(',', '')) : null
}

function formatShanghaiDate(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date)
}

async function syncProfile() {
  const response = await request(`https://api.github.com/users/${LOGIN}`)
  const profile = JSON.parse(response)
  return {
    login: profile.login,
    name: profile.name || 'omnifj',
    avatarUrl: profile.avatar_url,
    htmlUrl: profile.html_url,
    publicRepos: profile.public_repos,
    followers: profile.followers,
    following: profile.following,
    joinedAt: profile.created_at.slice(0, 10)
  }
}

async function syncRepos() {
  const repos = []
  for (let page = 1; page <= 5; page++) {
    const response = await request(
      `https://api.github.com/users/${LOGIN}/repos?per_page=100&sort=pushed&page=${page}`
    )
    const batch = JSON.parse(response)
    repos.push(...batch)
    if (batch.length < 100) break
  }
  return repos
    .filter((repo) => !repo.fork)
    .map((repo) => ({
      name: repo.name,
      description: repo.description ?? '',
      language: repo.language ?? '',
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      url: repo.html_url,
      homepage: repo.homepage || '',
      topics: repo.topics ?? [],
      pushedAt: repo.pushed_at,
      createdAt: repo.created_at
    }))
    .sort((a, b) => new Date(b.pushedAt) - new Date(a.pushedAt))
}

async function main() {
  console.log(`Syncing public GitHub data for @${LOGIN}...`)
  const [profile, repos] = await Promise.all([syncProfile(), syncRepos()])
  const now = new Date()
  const snapshotDate = formatShanghaiDate(now)

  const views = {}

  const rollingHtml = await request(`https://github.com/users/${LOGIN}/contributions`)
  const rollingDays = parseContributionHtml(rollingHtml)
  assertContinuous(rollingDays, 'last12')
  const rollingTotal = rollingDays.reduce((sum, day) => sum + day.count, 0)
  const rollingHeading = headingTotal(rollingHtml)
  if (rollingHeading !== null && rollingHeading !== rollingTotal) {
    console.warn(
      `  ! last12 heading says ${rollingHeading}, parsed ${rollingTotal}; keeping parsed daily data`
    )
  }
  views.last12 = {
    key: 'last12',
    kind: 'rolling',
    label: '近一年',
    days: rollingDays
  }
  console.log(
    `  last12  ${rollingDays[0].date} .. ${rollingDays.at(-1).date}  ${rollingTotal} contributions / ${rollingDays.length} days`
  )

  for (const year of YEARS) {
    const html = await request(
      `https://github.com/users/${LOGIN}/contributions?from=${year}-01-01&to=${year}-12-31`
    )
    const days = parseContributionHtml(html)
    assertContinuous(days, String(year))
    const total = days.reduce((sum, day) => sum + day.count, 0)
    const heading = headingTotal(html)
    if (heading !== null && heading !== total) {
      console.warn(`  ! ${year} heading says ${heading}, parsed ${total}; keeping parsed daily data`)
    }
    views[year] = {
      key: String(year),
      kind: 'year',
      label: String(year),
      year,
      days
    }
    console.log(`  ${year}    ${days[0].date} .. ${days.at(-1).date}  ${total} contributions / ${days.length} days`)
  }

  const contributions = {
    profile,
    snapshot: {
      syncedAt: now.toISOString(),
      date: snapshotDate,
      source: `https://github.com/${LOGIN}?tab=overview&from=${YEARS[0]}-12-01&to=${snapshotDate}`
    },
    views
  }

  const dataDir = resolve(ROOT, 'src/data')
  await mkdir(dataDir, { recursive: true })
  await writeFile(resolve(dataDir, 'contributions.json'), `${JSON.stringify(contributions, null, 2)}\n`)
  await writeFile(resolve(dataDir, 'repos.json'), `${JSON.stringify(repos, null, 2)}\n`)

  try {
    const avatar = await request(`${profile.avatarUrl.split('?')[0]}?v=4&s=256`, { binary: true })
    const assetDir = resolve(ROOT, 'src/assets')
    await mkdir(assetDir, { recursive: true })
    await writeFile(resolve(assetDir, 'avatar.jpg'), avatar)
  } catch (error) {
    console.warn(`  ! avatar download skipped: ${error.message}`)
  }

  console.log(`Snapshot ${snapshotDate}: ${profile.publicRepos} repos, ${repos.length} non-fork repos written.`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
