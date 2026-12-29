import { GLOBAL_MAX, INITIAL_VIEW, VIEWS } from './data.js'
import { initAnalytics } from './analytics.js'
import { initTerrain } from './terrain.js'

const tabs = [...document.querySelectorAll('[data-view-tab]')]
const header = document.querySelector('[data-header]')
const navLinks = [...document.querySelectorAll('.nav-link[data-section]')]
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

let currentViewKey = INITIAL_VIEW

function syncTabs(key) {
  for (const tab of tabs) {
    const active = tab.dataset.viewTab === key
    tab.classList.toggle('is-active', active)
    tab.setAttribute('aria-pressed', String(active))
  }
}

function scrollToTerrain() {
  const target = document.querySelector('#terrain')
  if (!target) return
  target.scrollIntoView({
    behavior: reducedMotion.matches ? 'auto' : 'smooth',
    block: 'center'
  })
}

const terrain = initTerrain({
  views: VIEWS,
  globalMax: GLOBAL_MAX,
  initialView: INITIAL_VIEW
})

const analytics = initAnalytics({
  initialView: INITIAL_VIEW,
  onSelectYear(key) {
    applyView(key, { scrollToChart: true })
  }
})

syncTabs(INITIAL_VIEW)

function applyView(key, { scrollToChart = false } = {}) {
  const view = VIEWS[key]
  if (!view) return
  const changed = key !== currentViewKey
  if (changed) {
    currentViewKey = key
    syncTabs(key)
    terrain.setView(key)
    analytics.update(key)
  }
  if (scrollToChart) scrollToTerrain()
}

for (const tab of tabs) {
  tab.addEventListener('click', () => {
    applyView(tab.dataset.viewTab)
  })
}

// -----------------------------------------------------------------------------
// Header: frosted state + scrollspy
// -----------------------------------------------------------------------------
function updateHeader() {
  if (header) header.classList.toggle('is-scrolled', window.scrollY > 14)

  const probe = window.scrollY + window.innerHeight * 0.36
  let activeId = 'top'
  for (const link of navLinks) {
    const section = document.getElementById(link.dataset.section)
    if (!section) continue
    if (section.offsetTop <= probe) activeId = link.dataset.section
  }
  for (const link of navLinks) {
    const active = link.dataset.section === activeId
    link.classList.toggle('is-active', active)
    if (active) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  }
}

let scrollTicking = false
window.addEventListener(
  'scroll',
  () => {
    if (scrollTicking) return
    scrollTicking = true
    requestAnimationFrame(() => {
      scrollTicking = false
      updateHeader()
    })
  },
  { passive: true }
)
window.addEventListener('resize', updateHeader, { passive: true })
updateHeader()
