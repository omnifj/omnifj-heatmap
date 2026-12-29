import avatarUrl from './assets/avatar.jpg'
import {
  ARCHIVE,
  CAREER_TOTAL,
  FEATURED_REPOS,
  LANGUAGE_COLORS,
  LANGUAGES,
  VIEWS,
  profile,
  snapshot
} from './data.js'
import {
  MAX_MONTH_BRICKS,
  TIERS,
  formatDotDate,
  formatInteger,
  formatRange,
  monthBricks,
  monthTier,
  tierForCount
} from './lib/stats.js'

const SVG_ARROW = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6"/></svg>`

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])
}

const easeOutCubic = (t) => 1 - (1 - t) ** 3
const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

function monthDisplayName(month, view) {
  return view.kind === 'rolling' ? `${month.year} 年 ${month.month} 月` : `${month.month} 月`
}

function monthShortLabel(month, view) {
  if (view.kind === 'rolling') {
    return `<span class="label-year">${String(month.year).slice(2)}.</span>${String(
      month.month
    ).padStart(2, '0')}`
  }
  return `${month.month} 月`
}

export function initAnalytics({ initialView, onSelectYear }) {
  const current = {
    viewKey: initialView,
    monthly: null,
    firstRender: true
  }
  const numberTweens = new WeakMap()
  const dom = {}

  const q = (selector) => document.querySelector(selector)
  const qa = (selector) => [...document.querySelectorAll(selector)]

  dom.statEls = {
    total: q('[data-stat="total"]'),
    active: q('[data-stat="active"]'),
    streak: q('[data-stat="streak"]'),
    peak: q('[data-stat="peak"]')
  }
  dom.noteTotal = q('[data-stat-note="total"]')
  dom.deltaTotal = q('[data-stat-delta="total"]')
  dom.noteActive = q('[data-stat-note="active"]')
  dom.noteStreak = q('[data-stat-note="streak"]')
  dom.notePeak = q('[data-stat-note="peak"]')
  dom.activeRing = q('[data-stat-ring="active"]')
  dom.readoutView = q('[data-readout-view]')
  dom.readoutPeriod = q('[data-readout-period]')
  dom.announcement = q('[data-stats-announcement]')
  dom.monthlyChart = q('[data-monthly-chart]')
  dom.monthlyCount = q('[data-monthly-count]')
  dom.monthlyName = q('[data-monthly-name]')
  dom.monthlyDetail = q('[data-monthly-detail]')
  dom.monthlyReadout = q('[data-monthly-readout]')
  dom.rhythmHighlight = q('[data-rhythm-highlight]')
  dom.weekdayChart = q('[data-weekday-chart]')
  dom.weekdayHighlight = q('[data-weekday-highlight]')
  dom.weekdayStatement = q('[data-weekday-statement]')
  dom.weekdayNote = q('[data-weekday-note]')
  dom.archiveGrid = q('[data-archive-grid]')
  dom.repoList = q('[data-repo-list]')
  dom.repoCount = q('[data-repo-count]')
  dom.languageChips = q('[data-language-chips]')
  dom.avatar = q('[data-avatar]')
  dom.statsGrid = q('[data-stats-grid]')

  // ---------------------------------------------------------------------------
  // Static data bindings: profile, repositories, archive cards, snapshot dates
  // ---------------------------------------------------------------------------
  function hydrateProfile() {
    if (dom.avatar) {
      dom.avatar.src = avatarUrl
      dom.avatar.alt = `${profile.name}（${profile.login}）的 GitHub 头像`
    }
    const joined = formatDotDate(profile.joinedAt)
    for (const el of qa('[data-hero-total]')) el.textContent = formatInteger(CAREER_TOTAL)
    for (const el of qa('[data-hero-repos]')) el.textContent = String(profile.publicRepos)
    for (const el of qa('[data-hero-since]')) el.textContent = joined.slice(0, 7)
    for (const el of qa('[data-profile-repos]')) el.textContent = String(profile.publicRepos)
    for (const el of qa('[data-profile-followers]')) el.textContent = String(profile.followers)
    for (const el of qa('[data-profile-following]')) el.textContent = String(profile.following)
    for (const el of qa('[data-profile-joined]')) el.textContent = joined
    for (const el of qa('[data-snapshot-date]')) el.textContent = formatDotDate(snapshot.date)
    for (const el of qa('[data-github-link]')) el.href = profile.htmlUrl

    if (dom.languageChips) {
      dom.languageChips.innerHTML = LANGUAGES.map((language) => {
        const color = LANGUAGE_COLORS[language.name] ?? LANGUAGE_COLORS.Other
        return `<span class="lang-chip"><i style="background:${color}" aria-hidden="true"></i>${escapeHtml(language.name)}<b>${language.count}</b></span>`
      }).join('')
    }
  }

  function hydrateRepos() {
    if (!dom.repoList) return
    if (dom.repoCount) {
      dom.repoCount.textContent = `${String(FEATURED_REPOS.length).padStart(2, '0')} / ${profile.publicRepos}`
    }
    dom.repoList.innerHTML = FEATURED_REPOS.map((repo, index) => {
      const language = repo.language || '其他'
      const color = LANGUAGE_COLORS[repo.language] ?? LANGUAGE_COLORS.Other
      const meta = [
        `<span class="repo-lang"><i style="background:${color}" aria-hidden="true"></i>${escapeHtml(language)}</span>`,
        `<span>${formatDotDate(repo.pushedAt.slice(0, 10))} 更新</span>`,
        repo.stars > 0 ? `<span class="repo-star">★ ${repo.stars}</span>` : ''
      ]
        .filter(Boolean)
        .join('<span class="meta-sep" aria-hidden="true">·</span>')
      return `
        <li class="repo-item">
          <a class="repo-link" href="${escapeHtml(repo.url)}" target="_blank" rel="noopener noreferrer">
            <span class="repo-index">${String(index + 1).padStart(2, '0')}</span>
            <span class="repo-body">
              <span class="repo-name">${escapeHtml(repo.name)}</span>
              ${repo.description ? `<span class="repo-desc">${escapeHtml(repo.description)}</span>` : ''}
              <span class="repo-meta">${meta}</span>
            </span>
            <span class="repo-go" aria-hidden="true">${SVG_ARROW}</span>
          </a>
        </li>`
    }).join('')
  }

  const archivePeak = Math.max(
    1,
    ...ARCHIVE.flatMap((view) => view.summary.months.map((month) => month.count))
  )

  function buildArchive() {
    if (!dom.archiveGrid) return
    dom.archiveGrid.innerHTML = ARCHIVE.map((view) => {
      const { summary } = view
      const spark = summary.months
        .map((month) => {
          const height = Math.max(6, Math.round((month.count / archivePeak) * 100))
          const peak = month.key === summary.bestMonth.key ? ' is-peak' : ''
          return `<i class="${peak.trim()}" style="--h:${height}%"></i>`
        })
        .join('')
      return `
        <button type="button" class="year-card" data-year-card="${view.key}" aria-pressed="false">
          <span class="year-card__top">
            <span class="year-card__year">${view.year}</span>
            <span class="year-card__tag">
              <i aria-hidden="true"></i>
              <span>${escapeHtml(view.tag.label)}<small>${escapeHtml(view.tag.en)}</small></span>
            </span>
          </span>
          <span class="year-card__total">
            <strong>${summary.total}</strong>
            <span>次贡献</span>
          </span>
          <span class="year-card__blurb">${escapeHtml(view.blurb)}</span>
          <span class="year-card__spark" aria-hidden="true">${spark}</span>
          <span class="year-card__metrics">
            <span><small>活跃天数</small><strong>${summary.activeDays} 天</strong></span>
            <span><small>最长连续</small><strong>${summary.longestStreak.days} 天</strong></span>
            <span><small>单日峰值</small><strong>${summary.maxCount} 次</strong></span>
          </span>
          <span class="year-card__cta">
            <span>在地貌中查看</span>
            <span class="year-card__arrow" aria-hidden="true">${SVG_ARROW}</span>
          </span>
        </button>`
    }).join('')
  }

  dom.archiveGrid?.addEventListener('click', (event) => {
    const card = event.target.closest('[data-year-card]')
    if (!card) return
    onSelectYear?.(card.dataset.yearCard)
  })

  // ---------------------------------------------------------------------------
  // Number tweens for the four readout stats
  // ---------------------------------------------------------------------------
  function setStatNumber(el, to, animate) {
    if (!el) return
    const previous = Number(el.dataset.value ?? el.textContent.replace(/[^\d.-]/g, '')) || 0
    el.dataset.value = String(to)
    const running = numberTweens.get(el)
    if (running) cancelAnimationFrame(running)
    numberTweens.delete(el)

    if (!animate || prefersReducedMotion() || previous === to) {
      el.textContent = formatInteger(to)
      return
    }

    const start = performance.now()
    const duration = 560
    function tick(now) {
      const progress = Math.min(1, (now - start) / duration)
      el.textContent = formatInteger(previous + (to - previous) * easeOutCubic(progress))
      if (progress < 1) {
        numberTweens.set(el, requestAnimationFrame(tick))
      } else {
        el.textContent = formatInteger(to)
        numberTweens.delete(el)
      }
    }
    numberTweens.set(el, requestAnimationFrame(tick))
  }

  function renderStats(view, animate) {
    const { summary } = view
    setStatNumber(dom.statEls.total, summary.total, animate)
    setStatNumber(dom.statEls.active, summary.activeDays, animate)
    setStatNumber(dom.statEls.streak, summary.longestStreak.days, animate)
    setStatNumber(dom.statEls.peak, summary.maxCount, animate)

    if (dom.readoutView) dom.readoutView.textContent = view.title
    if (dom.readoutPeriod) dom.readoutPeriod.textContent = view.periodLabel

    if (view.kind === 'year' && view.comparison?.text) {
      if (dom.noteTotal) dom.noteTotal.textContent = `较 ${view.comparison.previousKey} 年`
      if (dom.deltaTotal) {
        dom.deltaTotal.hidden = false
        dom.deltaTotal.textContent = view.comparison.text
        dom.deltaTotal.classList.toggle('is-up', (view.comparison.change ?? 0) > 0)
        dom.deltaTotal.classList.toggle('is-down', (view.comparison.change ?? 0) < 0)
      }
    } else {
      if (dom.noteTotal) {
        dom.noteTotal.textContent =
          view.kind === 'year'
            ? `日均 ${summary.avgPerDay.toFixed(2)} 次 · 起点之年`
            : `${summary.days} 天 · 日均 ${summary.avgPerDay.toFixed(2)} 次`
      }
      if (dom.deltaTotal) dom.deltaTotal.hidden = true
    }

    if (dom.noteActive) {
      dom.noteActive.textContent = `活跃占比 ${summary.activeRate.toFixed(1)}%`
    }
    if (dom.activeRing) {
      dom.activeRing.style.setProperty('--value', summary.activeRate.toFixed(1))
      dom.activeRing.setAttribute('aria-label', `活跃占比 ${summary.activeRate.toFixed(1)}%`)
    }
    if (dom.noteStreak) {
      dom.noteStreak.textContent =
        summary.longestStreak.days > 0
          ? formatRange(summary.longestStreak.start, summary.longestStreak.end)
          : '暂无连续记录'
    }
    if (dom.notePeak) {
      dom.notePeak.textContent = `${formatDotDate(summary.peakDate)} · ${summary.peakWeekday.short}`
    }
    if (dom.statsGrid) dom.statsGrid.dataset.view = view.key
    if (dom.announcement && !current.firstRender) {
      dom.announcement.textContent = `已切换至${view.title}：${summary.total} 次贡献，${summary.activeDays} 天活跃，最长连续 ${summary.longestStreak.days} 天，单日峰值 ${summary.maxCount} 次。`
    }
  }

  // ---------------------------------------------------------------------------
  // Monthly rhythm: stacked pixel-brick chart + linked readout
  // ---------------------------------------------------------------------------
  function monthlyView() {
    const { view, selectedKey, previewKey } = current.monthly
    const { summary } = view
    const key = previewKey ?? selectedKey ?? summary.bestMonth.key
    return summary.months.find((month) => month.key === key) ?? summary.bestMonth
  }

  function syncMonthlyClasses() {
    if (!current.monthly || !dom.monthlyChart) return
    const { selectedKey, previewKey } = current.monthly
    const { summary } = current.monthly.view
    const activeKey = previewKey ?? selectedKey ?? summary.bestMonth.key
    for (const button of dom.monthlyChart.querySelectorAll('.month')) {
      const key = button.dataset.monthKey
      button.classList.toggle('is-best', key === summary.bestMonth.key)
      button.classList.toggle('is-selected', key === selectedKey)
      button.classList.toggle('is-current', key === activeKey)
      button.setAttribute('aria-pressed', String(key === selectedKey))
    }
  }

  function updateMonthlyReadout() {
    if (!current.monthly) return
    const { view } = current.monthly
    const month = monthlyView()
    const share = view.summary.total ? (month.count / view.summary.total) * 100 : 0
    if (dom.monthlyCount) dom.monthlyCount.textContent = String(month.count)
    if (dom.monthlyName) dom.monthlyName.textContent = monthDisplayName(month, view)
    if (dom.monthlyDetail) {
      dom.monthlyDetail.textContent = `活跃 ${month.activeDays} 天 · 贡献占比 ${share.toFixed(1)}%`
    }
    syncMonthlyClasses()
  }

  function setMonthlyPreview(key) {
    if (!current.monthly) return
    if (current.monthly.previewKey === key) return
    current.monthly.previewKey = key
    updateMonthlyReadout()
  }

  function renderMonthly(view) {
    if (!dom.monthlyChart) return
    const { months, bestMonth } = view.summary
    const bestCount = bestMonth.count || 1
    current.monthly = { view, selectedKey: null, previewKey: null }
    dom.monthlyChart.style.setProperty('--month-count', months.length)
    dom.monthlyChart.style.setProperty('--max-bricks', MAX_MONTH_BRICKS)
    dom.monthlyChart.innerHTML = months
      .map((month) => {
        const tier = TIERS[monthTier(month.count, bestCount)]
        const bricks = month.count > 0 ? monthBricks(month.count, bestCount, MAX_MONTH_BRICKS) : 1
        const brickHtml = Array.from(
          { length: bricks },
          () => `<i class="brick" style="background:${tier.color}" aria-hidden="true"></i>`
        ).join('')
        const label = monthDisplayName(month, view)
        return `
          <button type="button" class="month" data-month-key="${month.key}" aria-pressed="false"
            aria-label="${label}：${month.count} 次贡献，活跃 ${month.activeDays} 天">
            <span class="month__count" aria-hidden="true">${month.count}</span>
            <span class="month__stack" aria-hidden="true">${brickHtml}</span>
            <span class="month__label" aria-hidden="true">${monthShortLabel(month, view)}</span>
          </button>`
      })
      .join('')

    if (dom.rhythmHighlight) {
      dom.rhythmHighlight.textContent = `${monthDisplayName(bestMonth, view)} · ${bestMonth.count} 次`
    }
    updateMonthlyReadout()
  }

  dom.monthlyChart?.addEventListener('pointerover', (event) => {
    const button = event.target.closest('.month')
    if (button) setMonthlyPreview(button.dataset.monthKey)
  })
  dom.monthlyChart?.addEventListener('pointerout', (event) => {
    const from = event.target.closest?.('.month')
    if (!from) return
    const to = event.relatedTarget?.closest?.('.month')
    if (to !== from) setMonthlyPreview(to?.dataset.monthKey ?? null)
  })
  dom.monthlyChart?.addEventListener('pointerleave', () => setMonthlyPreview(null))
  dom.monthlyChart?.addEventListener('focusin', (event) => {
    const button = event.target.closest('.month')
    if (button) setMonthlyPreview(button.dataset.monthKey)
  })
  dom.monthlyChart?.addEventListener('focusout', (event) => {
    const from = event.target.closest?.('.month')
    if (!from) return
    const to = event.relatedTarget?.closest?.('.month')
    if (to !== from) setMonthlyPreview(to?.dataset.monthKey ?? null)
  })
  dom.monthlyChart?.addEventListener('click', (event) => {
    const button = event.target.closest('.month')
    if (!button || !current.monthly) return
    const key = button.dataset.monthKey
    current.monthly.selectedKey = current.monthly.selectedKey === key ? null : key
    updateMonthlyReadout()
  })
  dom.monthlyChart?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && current.monthly) {
      current.monthly.selectedKey = null
      current.monthly.previewKey = null
      updateMonthlyReadout()
    }
  })

  // ---------------------------------------------------------------------------
  // Weekday rhythm
  // ---------------------------------------------------------------------------
  function renderWeekday(view) {
    const { summary } = view
    const maxWeekday = Math.max(1, ...summary.weekdays.map((weekday) => weekday.count))
    if (dom.weekdayChart) {
      dom.weekdayChart.innerHTML = summary.weekdays
        .map((weekday) => {
          const width = Math.max(0, (weekday.count / maxWeekday) * 100)
          const top = weekday.index === summary.topWeekday.index
          return `
            <div class="weekday-row${top ? ' is-top' : ''}" style="--bar:${width.toFixed(1)}%">
              <span class="weekday-label">${weekday.short}<small>${weekday.en}</small></span>
              <span class="weekday-track"><span class="weekday-fill"></span></span>
              <span class="weekday-count">${weekday.count}</span>
            </div>`
        })
        .join('')
    }
    if (dom.weekdayHighlight) {
      dom.weekdayHighlight.textContent = `${summary.topWeekday.short} · ${summary.topWeekday.count} 次`
    }
    if (dom.weekdayStatement) {
      dom.weekdayStatement.textContent = `${summary.topWeekday.short}，最常敲代码。`
    }
    if (dom.weekdayNote) {
      const prefix = view.kind === 'rolling' ? '过去一年' : '这一年'
      dom.weekdayNote.textContent = `${prefix}，${summary.topWeekday.short}接住了最多的提交（${summary.topWeekday.count} 次），${summary.quietWeekday.short}最安静（${summary.quietWeekday.count} 次）；周末贡献占 ${summary.weekendShare.toFixed(1)}%。`
    }
    if (dom.weekdayChart) {
      dom.weekdayChart.setAttribute(
        'aria-label',
        summary.weekdays.map((weekday) => `${weekday.short} ${weekday.count} 次`).join('，')
      )
    }
  }

  // ---------------------------------------------------------------------------
  // View-level rendering
  // ---------------------------------------------------------------------------
  function setActiveYear(key) {
    if (!dom.archiveGrid) return
    for (const card of dom.archiveGrid.querySelectorAll('[data-year-card]')) {
      const active = card.dataset.yearCard === key
      card.classList.toggle('is-active', active)
      card.setAttribute('aria-pressed', String(active))
    }
  }

  function renderAll(view, { animateStats = false } = {}) {
    renderStats(view, animateStats)
    renderMonthly(view)
    renderWeekday(view)
    setActiveYear(view.key)
    current.viewKey = view.key
    current.firstRender = false
  }

  hydrateProfile()
  hydrateRepos()
  buildArchive()
  renderAll(VIEWS[initialView], { animateStats: false })

  return {
    update(key) {
      const view = VIEWS[key]
      if (!view) return
      renderAll(view, { animateStats: true })
    }
  }
}
