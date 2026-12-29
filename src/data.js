import contributions from './data/contributions.json'
import repositories from './data/repos.json'
import {
  buildView,
  formatDotDate,
  formatRange,
  formatSignedPercent,
  percentChange
} from './lib/stats.js'

export const profile = contributions.profile
export const snapshot = contributions.snapshot
export const allRepos = repositories

export const VIEW_ORDER = ['last12', '2026', '2025', '2024']
export const YEAR_KEYS = ['2024', '2025', '2026']
export const INITIAL_VIEW = 'last12'

/** Highest daily count across every view — shared so terrain heights are comparable. */
export const GLOBAL_MAX = Math.max(
  1,
  ...Object.values(contributions.views).flatMap((view) => view.days.map((day) => day.count))
)

function compareView(yearView) {
  if (yearView.kind !== 'year') return null
  const previousRaw = contributions.views[yearView.year - 1]
  if (!previousRaw) return null
  const previousTotal = previousRaw.days.reduce((sum, day) => sum + day.count, 0)
  const change = percentChange(yearView.summary.total, previousTotal)
  return {
    previousKey: String(yearView.year - 1),
    previousTotal,
    change,
    text: change === null ? null : formatSignedPercent(change)
  }
}

function archiveTag(view) {
  if (!view.comparison) return { label: '起点 · 长跑', en: 'ORIGIN' }
  const change = view.comparison.change ?? 0
  if (change >= 25) return { label: '上升 · 脉冲', en: 'SURGE' }
  if (change <= -15) return { label: '回落 · 蓄力', en: 'RESET' }
  return { label: '稳定 · 深耕', en: 'STEADY' }
}

function archiveBlurb(view) {
  const { summary, comparison } = view
  const month = summary.bestMonth
  if (!comparison) {
    return `${month.label}最活跃（${month.count} 次），并写下了 ${summary.longestStreak.days} 天的连续纪录。`
  }
  const direction = (comparison.change ?? 0) >= 0 ? '增长' : '回落'
  return `${month.label}最活跃（${month.count} 次），全年较上年${direction} ${Math.abs(comparison.change).toFixed(1)}%。`
}

function buildDescriptor(raw) {
  const base = buildView(raw, GLOBAL_MAX)
  const { summary } = base
  const descriptor = {
    key: base.key,
    kind: base.kind,
    year: base.year ?? null,
    tabLabel: raw.kind === 'rolling' ? '近一年' : String(raw.year),
    title: raw.kind === 'rolling' ? '近一年' : `${raw.year} 年`,
    periodEn: raw.kind === 'rolling' ? 'LAST 12 MONTHS' : `YEAR ${raw.year}`,
    days: base.days,
    coordinates: base.coordinates,
    summary,
    currentStreak: base.currentStreak,
    rangeLabel: formatRange(summary.start, summary.end),
    periodLabel: `${formatDotDate(summary.start)} — ${formatDotDate(summary.end)}`,
    comparison: compareView({ ...base, summary })
  }
  descriptor.tag = archiveTag(descriptor)
  descriptor.blurb = archiveBlurb(descriptor)
  return descriptor
}

/** @type {Record<string, ReturnType<typeof buildDescriptor>>} */
export const VIEWS = Object.fromEntries(
  VIEW_ORDER.map((key) => [key, buildDescriptor(contributions.views[key])])
)

/** Chronological archive cards for the three full calendar years. */
export const ARCHIVE = YEAR_KEYS.map((key) => VIEWS[key])

export const CAREER_TOTAL = ARCHIVE.reduce((sum, view) => sum + view.summary.total, 0)

export const LANGUAGES = (() => {
  const counts = new Map()
  for (const repo of allRepos) {
    if (!repo.language) continue
    counts.set(repo.language, (counts.get(repo.language) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
})()

const FEATURED_REPO_NAMES = [
  'dsh-project-shader',
  'webpack-demo',
  'omnifj.github.io',
  'super-agent',
  'dsh-learn',
  'pixel-artist'
]

export const FEATURED_REPOS = FEATURED_REPO_NAMES.map((name) =>
  allRepos.find((repo) => repo.name === name)
).filter(Boolean)

export const LANGUAGE_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  CSS: '#8f5bd7',
  Go: '#00add8',
  Dart: '#00b4ab',
  Other: '#9ba79d'
}
