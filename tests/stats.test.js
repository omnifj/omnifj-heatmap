import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import {
  MAX_BAR_UNITS,
  MIN_BAR_UNITS,
  buildView,
  formatLongDate,
  formatRange,
  formatShortDate,
  formatSignedPercent,
  heightUnits,
  monthBricks,
  monthTier,
  percentChange,
  summarizeDays,
  tierForCount,
  withCalendarCoordinates
} from '../src/lib/stats.js'

const data = JSON.parse(
  await readFile(new URL('../src/data/contributions.json', import.meta.url), 'utf8')
)
const views = Object.fromEntries(
  Object.entries(data.views).map(([key, view]) => [key, buildView(view, 24)])
)

test('tier thresholds are absolute and cover every count', () => {
  assert.equal(tierForCount(0), 0)
  assert.equal(tierForCount(1), 1)
  assert.equal(tierForCount(2), 1)
  assert.equal(tierForCount(3), 2)
  assert.equal(tierForCount(5), 2)
  assert.equal(tierForCount(6), 3)
  assert.equal(tierForCount(11), 3)
  assert.equal(tierForCount(12), 4)
  assert.equal(tierForCount(100), 4)
})

test('date formatting is UTC-safe and compact', () => {
  assert.equal(formatLongDate('2026-06-16'), '2026年6月16日 · 周二')
  assert.equal(formatShortDate('2026-12-29'), '12月29日 · 周二')
  assert.equal(formatRange('2024-08-20', '2024-12-08'), '2024.08.20 — 12.08')
  assert.equal(formatRange('2025-12-28', '2026-12-29'), '2025.12.28 — 2026.12.29')
  assert.equal(formatRange('2026-01-01', '2026-01-01'), '2026.01.01')
})

test('percent helpers keep direction and one decimal', () => {
  assert.ok(Math.abs(percentChange(328, 187) - 75.4010695) < 1e-6)
  assert.equal(formatSignedPercent(percentChange(328, 187)), '+75.4%')
  assert.equal(formatSignedPercent(percentChange(187, 268)), '−30.2%')
  assert.equal(formatSignedPercent(0), '±0.0%')
  assert.equal(percentChange(10, 0), null)
  assert.equal(formatSignedPercent(null), null)
})

test('calendar coordinates match GitHub Sunday-first weeks', () => {
  const sample = withCalendarCoordinates([
    { date: '2026-01-01', count: 1 },
    { date: '2026-12-29', count: 6 }
  ])
  assert.equal(sample[0].week, 0)
  assert.equal(sample[0].weekday, 4)
  assert.equal(sample[1].week, 52)
  assert.equal(sample[1].weekday, 2)
  const leap = withCalendarCoordinates([
    { date: '2024-01-01', count: 0 },
    { date: '2024-12-31', count: 1 }
  ])
  assert.equal(leap[0].week, 0)
  assert.equal(leap[0].weekday, 1)
  assert.equal(leap[1].week, 52)

  for (const view of Object.values(views)) {
    const weeks = new Set(view.coordinates.map((day) => day.week))
    assert.equal(weeks.size, 53, `${view.key} should span 53 week columns`)
    assert.equal(Math.max(...weeks), 52)
  }
})

test('streaks and totals on a tiny hand-checked fixture', () => {
  const summary = summarizeDays([
    { date: '2026-01-01', count: 2 },
    { date: '2026-01-02', count: 1 },
    { date: '2026-01-03', count: 0 },
    { date: '2026-01-04', count: 4 },
    { date: '2026-01-05', count: 3 }
  ])
  assert.equal(summary.total, 10)
  assert.equal(summary.activeDays, 4)
  assert.equal(summary.maxCount, 4)
  assert.equal(summary.peakDate, '2026-01-04')
  assert.deepEqual(summary.longestStreak, {
    days: 2,
    start: '2026-01-01',
    end: '2026-01-02'
  })
  assert.equal(summary.bestMonth.key, '2026-01')
  assert.equal(summary.bestMonth.count, 10)
  assert.equal(summary.topWeekday.short, '周日')
  assert.equal(summary.weekendShare, 40)
})

test('year 2024 matches GitHub public totals and shape', () => {
  const s = views['2024'].summary
  assert.equal(s.total, 268)
  assert.equal(s.activeDays, 196)
  assert.equal(s.avgPerDay.toFixed(2), '0.73')
  assert.equal(s.maxCount, 4)
  assert.equal(s.peakDate, '2024-10-16')
  assert.equal(s.longestStreak.days, 111)
  assert.equal(s.longestStreak.start, '2024-08-20')
  assert.equal(s.longestStreak.end, '2024-12-08')
  assert.equal(s.bestMonth.key, '2024-11')
  assert.equal(s.bestMonth.count, 54)
  assert.equal(s.topWeekday.short, '周二')
  assert.equal(s.months.length, 12)
})

test('year 2025 matches GitHub public totals and shape', () => {
  const s = views['2025'].summary
  assert.equal(s.total, 187)
  assert.equal(s.activeDays, 136)
  assert.equal(s.maxCount, 9)
  assert.equal(s.peakDate, '2025-05-05')
  assert.equal(s.longestStreak.days, 34)
  assert.equal(s.longestStreak.start, '2025-01-01')
  assert.equal(s.longestStreak.end, '2025-02-03')
  assert.equal(s.bestMonth.key, '2025-01')
  assert.equal(s.bestMonth.count, 43)
  assert.equal(s.topWeekday.short, '周一')
  assert.equal(s.months.length, 12)
})

test('year 2026 matches GitHub public totals and shape', () => {
  const s = views['2026'].summary
  assert.equal(s.total, 328)
  assert.equal(s.activeDays, 126)
  assert.equal(s.maxCount, 24)
  assert.equal(s.peakDate, '2026-06-16')
  assert.equal(s.longestStreak.days, 12)
  assert.equal(s.longestStreak.start, '2026-09-29')
  assert.equal(s.longestStreak.end, '2026-10-10')
  assert.equal(s.bestMonth.key, '2026-06')
  assert.equal(s.bestMonth.count, 94)
  assert.equal(s.topWeekday.short, '周二')
  assert.equal(s.quietWeekday.short, '周六')
  assert.equal(s.months.length, 12)
  assert.equal(s.months[5].count, 94)
  assert.equal(s.months[9].count, 69)
  assert.equal(formatSignedPercent(percentChange(s.total, views['2025'].summary.total)), '+75.4%')
})

test('rolling last 12 months matches the public GitHub graph (329)', () => {
  const s = views.last12.summary
  assert.equal(s.total, 329)
  assert.equal(s.activeDays, 127)
  assert.equal(s.maxCount, 24)
  assert.equal(s.peakDate, '2026-06-16')
  assert.equal(s.longestStreak.days, 12)
  assert.equal(s.bestMonth.key, '2026-06')
  assert.equal(s.bestMonth.count, 94)
  assert.equal(s.topWeekday.short, '周二')
  assert.equal(s.months.length, 13)
  assert.equal(s.months[0].key, '2025-12')
  assert.equal(s.months[0].count, 1)
  assert.equal(s.months.at(-1).key, '2026-12')
  assert.equal(s.start, '2025-12-28')
  assert.equal(s.end, '2026-12-29')
  assert.equal(views.last12.currentStreak, 1)
})

test('three calendar years add up to 783 contributions', () => {
  const total = ['2024', '2025', '2026'].reduce((sum, key) => sum + views[key].summary.total, 0)
  assert.equal(total, 783)
  assert.equal(data.profile.publicRepos, 23)
  assert.equal(data.views['2024'].days.length, 366)
  assert.equal(data.views['2025'].days.length, 365)
  assert.equal(data.views['2026'].days.length, 365)
  assert.equal(data.views.last12.days.length, 367)
})

test('linear and log heights share floor and peak', () => {
  assert.equal(heightUnits(0, 24, 0), MIN_BAR_UNITS)
  assert.equal(heightUnits(24, 24, 0), MAX_BAR_UNITS)
  assert.equal(heightUnits(24, 24, 1), MAX_BAR_UNITS)
  assert.ok(heightUnits(1, 24, 0) < heightUnits(1, 24, 1))
  assert.ok(heightUnits(6, 24, 0) < heightUnits(6, 24, 1))
  assert.equal(heightUnits(12, 24, 0), (MIN_BAR_UNITS + MAX_BAR_UNITS) / 2)
  assert.ok(heightUnits(13, 24, 0) > (MIN_BAR_UNITS + MAX_BAR_UNITS) / 2)
})

test('monthly brick scale is relative and bounded', () => {
  assert.equal(monthBricks(94, 94), 18)
  assert.equal(monthBricks(0, 94), 0)
  assert.equal(monthBricks(1, 94), 1)
  assert.equal(monthBricks(69, 94), 13)
  assert.equal(monthTier(94, 94), 4)
  assert.equal(monthTier(69, 94), 3)
  assert.equal(monthTier(30, 94), 2)
  assert.equal(monthTier(7, 94), 1)
  assert.equal(monthTier(0, 94), 0)
})
