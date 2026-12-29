// Pure, timezone-safe helpers for GitHub contribution data.
// Every calendar date is treated as a UTC day so the UI is identical in all time zones.

export const WEEKDAYS = [
  { index: 0, short: '周日', long: '星期日', en: 'SUN' },
  { index: 1, short: '周一', long: '星期一', en: 'MON' },
  { index: 2, short: '周二', long: '星期二', en: 'TUE' },
  { index: 3, short: '周三', long: '星期三', en: 'WED' },
  { index: 4, short: '周四', long: '星期四', en: 'THU' },
  { index: 5, short: '周五', long: '星期五', en: 'FRI' },
  { index: 6, short: '周六', long: '星期六', en: 'SAT' }
]

/** Monday-first order for weekday charts. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

/**
 * Five visual tiers shared by the terrain, legend and copy.
 * Thresholds are absolute counts so colors stay comparable across years.
 */
export const TIERS = [
  { level: 0, name: '静默', range: '0 次', color: '#2b4d3c', hex: 0x2b4d3c },
  { level: 1, name: '微光', range: '1–2 次', color: '#4d9573', hex: 0x4d9573 },
  { level: 2, name: '生长', range: '3–5 次', color: '#84c97a', hex: 0x84c97a },
  { level: 3, name: '旺盛', range: '6–11 次', color: '#dce876', hex: 0xdce876 },
  { level: 4, name: '巅峰', range: '12+ 次', color: '#ff9a54', hex: 0xff9a54 }
]

export const MIN_BAR_UNITS = 3
export const MAX_BAR_UNITS = 118
export const MAX_MONTH_BRICKS = 18
export const ACCENT_HEX = 0xf7f1df

export function tierForCount(count) {
  const value = Math.max(0, Number(count) || 0)
  if (value === 0) return 0
  if (value <= 2) return 1
  if (value <= 5) return 2
  if (value <= 11) return 3
  return 4
}

export function tierFor(count) {
  return TIERS[tierForCount(count)]
}

/** Relative heat tier for a month inside one view (for the stacked brick chart). */
export function monthTier(count, bestCount) {
  if (!count || !bestCount) return 0
  const ratio = count / bestCount
  if (ratio >= 0.85) return 4
  if (ratio >= 0.55) return 3
  if (ratio >= 0.25) return 2
  return 1
}

export function monthBricks(count, bestCount, maximum = MAX_MONTH_BRICKS) {
  if (!count || !bestCount) return 0
  return Math.max(1, Math.round((count / bestCount) * maximum))
}

export function parseIsoDate(iso) {
  const [year, month, day] = String(iso).split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

export function isoFromDate(date) {
  return date.toISOString().slice(0, 10)
}

export function addDaysIso(iso, delta) {
  const date = parseIsoDate(iso)
  date.setUTCDate(date.getUTCDate() + delta)
  return isoFromDate(date)
}

export function weekdayOfIso(iso) {
  return parseIsoDate(iso).getUTCDay()
}

export function formatDotDate(iso) {
  return String(iso).replaceAll('-', '.')
}

export function formatMonthDay(iso) {
  const date = parseIsoDate(iso)
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`
}

/** e.g. 2026年6月16日 · 周二 */
export function formatLongDate(iso) {
  const date = parseIsoDate(iso)
  return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日 · ${
    WEEKDAYS[date.getUTCDay()].short
  }`
}

/** e.g. 6月16日 · 周二 */
export function formatShortDate(iso) {
  const date = parseIsoDate(iso)
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日 · ${WEEKDAYS[date.getUTCDay()].short}`
}

/** Compact calendar range, e.g. 2026.09.29 — 10.10 or 2025.12.28 — 2026.12.29. */
export function formatRange(startIso, endIso) {
  const start = parseIsoDate(startIso)
  const end = parseIsoDate(endIso)
  const startLabel = formatDotDate(startIso)
  if (startIso === endIso) return startLabel
  if (start.getUTCFullYear() === end.getUTCFullYear()) {
    const mm = String(end.getUTCMonth() + 1).padStart(2, '0')
    const dd = String(end.getUTCDate()).padStart(2, '0')
    return `${startLabel} — ${mm}.${dd}`
  }
  return `${startLabel} — ${formatDotDate(endIso)}`
}

export function formatSignedPercent(value, digits = 1) {
  if (value === null || !Number.isFinite(value)) return null
  const rounded = Math.abs(value).toFixed(digits)
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±'
  return `${sign}${rounded}%`
}

export function percentChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null
  return ((current - previous) / previous) * 100
}

/**
 * Add week-column / weekday coordinates used by the isometric renderer.
 * Week 0 is the Sunday-anchored week that contains the first day in the range,
 * matching GitHub's calendar layout (partial first and last weeks included).
 */
export function withCalendarCoordinates(days) {
  if (!days.length) return []
  const first = parseIsoDate(days[0].date)
  const firstSunday = new Date(first)
  firstSunday.setUTCDate(firstSunday.getUTCDate() - first.getUTCDay())

  return days.map((day) => {
    const date = parseIsoDate(day.date)
    const weekday = date.getUTCDay()
    const week = Math.floor((date - firstSunday) / (7 * 86_400_000))
    return { ...day, week, weekday }
  })
}

/**
 * Compute every figure shown on the page for a contiguous list of days.
 * @param {Array<{date: string, count: number}>} rawDays
 */
export function summarizeDays(rawDays) {
  const days = [...rawDays]
    .map((day) => ({ date: day.date, count: Math.max(0, Number(day.count) || 0) }))
    .sort((a, b) => a.date.localeCompare(b.date))

  let total = 0
  let activeDays = 0
  let maxCount = 0
  let peakDate = days[0]?.date ?? null
  let runLength = 0
  let runStart = null
  let longest = { days: 0, start: null, end: null }

  const weekdayTotals = Array(7).fill(0)
  const weekdayActive = Array(7).fill(0)
  const tierCounts = Array(5).fill(0)
  const monthMap = new Map()

  for (const day of days) {
    const { date, count } = day
    const weekday = weekdayOfIso(date)
    const monthKey = date.slice(0, 7)

    total += count
    weekdayTotals[weekday] += count
    tierCounts[tierForCount(count)] += 1

    if (!monthMap.has(monthKey)) {
      const [year, month] = monthKey.split('-').map(Number)
      monthMap.set(monthKey, {
        key: monthKey,
        year,
        month,
        label: `${month}月`,
        shortLabel: `${String(year).slice(2)}.${String(month).padStart(2, '0')}`,
        count: 0,
        activeDays: 0,
        days: 0
      })
    }
    const bucket = monthMap.get(monthKey)
    bucket.count += count
    bucket.days += 1

    if (count > 0) {
      activeDays += 1
      weekdayActive[weekday] += 1
      bucket.activeDays += 1

      if (runLength === 0) runStart = date
      runLength += 1
      if (runLength > longest.days) {
        longest = { days: runLength, start: runStart, end: date }
      }
    } else {
      runLength = 0
      runStart = null
    }

    if (count > maxCount) {
      maxCount = count
      peakDate = date
    }
  }

  const months = [...monthMap.values()]
  let bestMonth = months[0] ?? null
  let quietMonth = months[0] ?? null
  for (const month of months) {
    if (!bestMonth || month.count > bestMonth.count) bestMonth = month
    if (!quietMonth || month.count < quietMonth.count) quietMonth = month
  }

  const weekdays = WEEK_ORDER.map((index) => ({
    index,
    short: WEEKDAYS[index].short,
    long: WEEKDAYS[index].long,
    en: WEEKDAYS[index].en,
    count: weekdayTotals[index],
    activeDays: weekdayActive[index],
    share: total ? (weekdayTotals[index] / total) * 100 : 0
  }))
  let topWeekday = weekdays[0]
  let quietWeekday = weekdays[0]
  for (const item of weekdays) {
    if (item.count > topWeekday.count) topWeekday = item
    if (item.count < quietWeekday.count) quietWeekday = item
  }

  const start = days[0]?.date ?? null
  const end = days.at(-1)?.date ?? null
  const weekendTotal = weekdayTotals[0] + weekdayTotals[6]

  return {
    days: days.length,
    start,
    end,
    total,
    activeDays,
    activeRate: days.length ? (activeDays / days.length) * 100 : 0,
    avgPerDay: days.length ? total / days.length : 0,
    avgPerActiveDay: activeDays ? total / activeDays : 0,
    maxCount,
    peakDate,
    peakWeekday: peakDate ? WEEKDAYS[weekdayOfIso(peakDate)] : null,
    longestStreak: longest,
    months,
    bestMonth,
    quietMonth,
    weekdayTotals,
    weekdayActive,
    weekdays,
    topWeekday,
    quietWeekday,
    weekendShare: total ? (weekendTotal / total) * 100 : 0,
    tierCounts
  }
}

/**
 * Normalize heights for the terrain. Both scales share the same floor and peak
 * across every view so years can be compared visually.
 */
export function heightUnits(count, globalMax, logMix = 0) {
  const value = Math.max(0, Number(count) || 0)
  const max = Math.max(1, globalMax)
  const linear = MIN_BAR_UNITS + (MAX_BAR_UNITS - MIN_BAR_UNITS) * (value / max)
  const logarithmic =
    MIN_BAR_UNITS +
    (MAX_BAR_UNITS - MIN_BAR_UNITS) * (Math.log1p(value) / Math.log1p(max))
  return linear + (logarithmic - linear) * logMix
}

export function buildView(rawView, globalMax) {
  const trailingActive = []
  for (let index = rawView.days.length - 1; index >= 0; index--) {
    if (rawView.days[index].count > 0) trailingActive.unshift(rawView.days[index])
    else break
  }
  return {
    ...rawView,
    coordinates: withCalendarCoordinates(rawView.days),
    summary: summarizeDays(rawView.days),
    globalMax,
    currentStreak: trailingActive.length
  }
}

export function formatInteger(value) {
  return Math.round(value).toLocaleString('en-US')
}
