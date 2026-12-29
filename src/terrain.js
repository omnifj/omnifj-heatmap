import {
  ACCENT_HEX,
  TIERS,
  formatLongDate,
  tierForCount
} from './lib/stats.js'
import { createTerrainRenderer } from './lib/terrain-renderer.js'

const DEFAULTS = { rotation: 45, elevation: 30, heightScale: 1, logMix: 0 }
const MIN_ELEVATION = 14
const MAX_ELEVATION = 72

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const normalizeDegrees = (value) => ((value % 360) + 360) % 360
const easeOutCubic = (t) => 1 - (1 - t) ** 3
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const tweenProgress = (now, tween) =>
  clamp((now - tween.start) / Math.max(1, tween.duration), 0, 1)

/**
 * Wire up the interactive isometric terrain inside #terrain.
 * Year tabs and analytics are coordinated by main.js through setView().
 */
export function initTerrain({ views, globalMax, initialView }) {
  const panel = document.querySelector('#terrain')
  const stage = panel.querySelector('[data-terrain-stage]')
  const canvas = panel.querySelector('[data-terrain-canvas]')
  const periodLabel = panel.querySelector('[data-period-label]')
  const hint = panel.querySelector('[data-terrain-hint]')
  const tooltip = panel.querySelector('[data-terrain-tooltip]')
  const tooltipDate = tooltip.querySelector('[data-tooltip-date]')
  const tooltipCount = tooltip.querySelector('[data-tooltip-count]')
  const tooltipTier = tooltip.querySelector('[data-tooltip-tier]')
  const readout = panel.querySelector('[data-readout]')
  const readoutDot = panel.querySelector('[data-readout-dot]')
  const readoutLabel = panel.querySelector('[data-readout-label]')
  const readoutSub = panel.querySelector('[data-readout-sub]')
  const logButton = panel.querySelector('[data-chart-action="log"]')
  const flatButton = panel.querySelector('[data-chart-action="flat"]')
  const resetButton = panel.querySelector('[data-chart-action="reset"]')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = createTerrainRenderer(canvas)

  let view = views[initialView] ?? Object.values(views)[0]
  let frameId = 0
  let drag = null
  let glide = null
  let heightTween = null
  let logTween = null
  let cameraTween = null

  const state = {
    rotation: DEFAULTS.rotation,
    elevation: DEFAULTS.elevation,
    heightScale: DEFAULTS.heightScale,
    logMix: DEFAULTS.logMix,
    logOn: false,
    flatOn: false,
    hovered: -1,
    selected: -1,
    active: -1
  }

  function schedule() {
    if (!frameId) frameId = requestAnimationFrame(frame)
  }

  function hideTooltip() {
    tooltip.classList.remove('is-visible')
  }

  function updateTooltip(index, clientX, clientY) {
    if (index < 0 || !view) {
      hideTooltip()
      return
    }
    const day = view.days[index]
    const tier = TIERS[tierForCount(day.count)]
    tooltipDate.textContent = formatLongDate(day.date)
    tooltipCount.textContent = String(day.count)
    tooltipTier.textContent = tier.name
    tooltip.style.setProperty('--tooltip-tier', tier.color)
    tooltip.classList.add('is-visible')

    const stageRect = stage.getBoundingClientRect()
    const width = tooltip.offsetWidth
    const height = tooltip.offsetHeight
    const localX = clientX - stageRect.left
    const localY = clientY - stageRect.top
    let x = localX + 18
    let y = localY - height - 16
    if (x + width > stageRect.width - 10) x = localX - width - 18
    if (x < 10) x = 10
    if (y < 10) y = localY + 22
    if (y + height > stageRect.height - 10) y = stageRect.height - height - 10
    tooltip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`
  }

  function setDot(color) {
    readoutDot.style.background = color
  }

  function updateReadout() {
    if (!view) return
    if (state.active >= 0) {
      const day = view.days[state.active]
      const tier = TIERS[tierForCount(day.count)]
      readoutLabel.textContent = formatLongDate(day.date)
      readoutSub.textContent = `${day.count} 次贡献 · ${tier.name}`
      setDot(tier.color)
      readout.dataset.state = 'day'
    } else {
      const { summary } = view
      readoutLabel.textContent = `${view.title} · ${summary.total} 次贡献`
      readoutSub.textContent = `${view.periodLabel} · ${summary.activeDays} 个活跃日`
      setDot(TIERS[3].color)
      readout.dataset.state = 'range'
    }
  }

  function syncActive() {
    const next = state.hovered >= 0 ? state.hovered : state.selected
    const hovered = state.hovered >= 0
    canvas.classList.toggle('is-pointing', hovered)
    if (next === state.active) return
    state.active = next
    updateReadout()
    schedule()
  }

  function hideHint() {
    if (!hint.hidden) hint.hidden = true
  }

  function hitTest(clientX, clientY) {
    if (!view) return -1
    const rect = canvas.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return -1
    const x = ((clientX - rect.left) * canvas.width) / rect.width
    const y = ((clientY - rect.top) * canvas.height) / rect.height
    return renderer.pick(x, y)
  }

  function orbit(rotation, elevation) {
    state.rotation = normalizeDegrees(rotation)
    state.elevation = clamp(elevation, MIN_ELEVATION, MAX_ELEVATION)
  }

  function atDefaultCamera() {
    return (
      Math.abs(state.rotation - DEFAULTS.rotation) < 0.05 &&
      Math.abs(state.elevation - DEFAULTS.elevation) < 0.05
    )
  }

  function syncResetButton() {
    const targetHeight = heightTween ? heightTween.to : state.heightScale
    const targetLog = logTween ? logTween.to : state.logMix
    const cameraSettled = !cameraTween && !glide && atDefaultCamera()
    const atDefault =
      !state.logOn &&
      !state.flatOn &&
      Math.abs(targetHeight - DEFAULTS.heightScale) < 0.001 &&
      Math.abs(targetLog - DEFAULTS.logMix) < 0.001 &&
      cameraSettled
    resetButton.disabled = atDefault
  }

  function animateHeight(to, duration = 340, ease = easeInOutCubic) {
    if (reducedMotion.matches) {
      heightTween = null
      state.heightScale = to
      return
    }
    heightTween = {
      from: state.heightScale,
      to,
      start: performance.now(),
      duration,
      ease
    }
  }

  function animateLog(to, duration = 320) {
    if (reducedMotion.matches) {
      logTween = null
      state.logMix = to
      return
    }
    logTween = {
      from: state.logMix,
      to,
      start: performance.now(),
      duration,
      ease: easeInOutCubic
    }
  }

  function syncToggleButtons() {
    logButton.setAttribute('aria-pressed', String(state.logOn))
    logButton.classList.toggle('is-active', state.logOn)
    flatButton.setAttribute('aria-pressed', String(state.flatOn))
    flatButton.classList.toggle('is-active', state.flatOn)
    syncResetButton()
  }

  function frame(now) {
    frameId = 0
    let running = false

    if (glide) {
      const progress = tweenProgress(now, glide)
      const eased = easeOutCubic(progress)
      orbit(glide.fromRotation + glide.turn * eased, glide.fromElevation + glide.tilt * eased)
      if (progress < 1) running = true
      else glide = null
    }

    if (cameraTween) {
      const progress = tweenProgress(now, cameraTween)
      const eased = cameraTween.ease(progress)
      state.rotation = cameraTween.fromRotation + (cameraTween.toRotation - cameraTween.fromRotation) * eased
      state.elevation =
        cameraTween.fromElevation + (cameraTween.toElevation - cameraTween.fromElevation) * eased
      if (progress < 1) {
        running = true
      } else {
        state.rotation = normalizeDegrees(cameraTween.toRotation)
        state.elevation = cameraTween.toElevation
        cameraTween = null
      }
    }

    if (heightTween) {
      const progress = tweenProgress(now, heightTween)
      const eased = heightTween.ease(progress)
      state.heightScale = heightTween.from + (heightTween.to - heightTween.from) * eased
      if (progress < 1) {
        running = true
      } else {
        state.heightScale = heightTween.to
        heightTween = null
      }
    }

    if (logTween) {
      const progress = tweenProgress(now, logTween)
      const eased = logTween.ease(progress)
      state.logMix = logTween.from + (logTween.to - logTween.from) * eased
      if (progress < 1) {
        running = true
      } else {
        state.logMix = logTween.to
        logTween = null
      }
    }

    const fading = renderer.render(
      {
        rotation: state.rotation,
        elevation: state.elevation,
        heightScale: state.heightScale,
        logMix: state.logMix,
        active: state.active,
        accent: ACCENT_HEX
      },
      reducedMotion.matches ? null : now
    )

    syncResetButton()
    if (running || fading) schedule()
  }

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    const changed = renderer.resize(
      rect.width,
      rect.height,
      window.devicePixelRatio || 1
    )
    if (changed) {
      hideTooltip()
      schedule()
    }
  }

  // ---------------------------------------------------------------------------
  // View switching
  // ---------------------------------------------------------------------------
  function setView(key, { animate = true } = {}) {
    const next = views[key]
    if (!next) return
    view = next
    state.hovered = -1
    state.selected = -1
    state.active = -1
    state.flatOn = false
    glide = null
    drag = null
    canvas.classList.remove('is-dragging', 'is-pointing')
    hideTooltip()

    renderer.setData(view.coordinates, { globalMax })
    periodLabel.textContent = view.periodLabel
    canvas.setAttribute(
      'aria-label',
      `${view.title}等距贡献热力图，共 ${view.summary.total} 次贡献。拖拽或使用方向键探索每一天。`
    )

    if (animate && !reducedMotion.matches) {
      state.heightScale = 0
      heightTween = {
        from: 0,
        to: 1,
        start: performance.now(),
        duration: 760,
        ease: easeOutCubic
      }
    } else {
      heightTween = null
      state.heightScale = 1
    }

    syncToggleButtons()
    updateReadout()
    schedule()
  }

  // ---------------------------------------------------------------------------
  // Pointer interactions: hover, click-to-pin, drag-to-orbit with a short glide
  // ---------------------------------------------------------------------------
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    cameraTween = null
    glide = null
    hideTooltip()
    drag = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      vx: 0,
      vy: 0,
      moved: false,
      // A 53-week grid covers a lot of ground; a gentle angular response keeps
      // rotations controllable instead of spinning the terrain out of view.
      scale: 200 / Math.max(380, canvas.clientWidth)
    }
    try {
      canvas.setPointerCapture(event.pointerId)
    } catch {
      /* pointer capture can fail for synthetic events */
    }
  })

  canvas.addEventListener('pointermove', (event) => {
    if (drag && drag.pointerId === event.pointerId) {
      const totalX = event.clientX - drag.startX
      const totalY = event.clientY - drag.startY
      if (!drag.moved) {
        if (Math.hypot(totalX, totalY) < 5) return
        drag.moved = true
        cameraTween = null
        glide = null
        state.hovered = -1
        state.selected = -1
        syncActive()
        hideTooltip()
        hideHint()
        canvas.classList.add('is-dragging')
        canvas.classList.remove('is-pointing')
      }
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      orbit(
        state.rotation - dx * drag.scale,
        state.elevation + dy * drag.scale * 0.55
      )
      const elapsed = Math.max(8, event.timeStamp - drag.time)
      drag.vx = dx / elapsed
      drag.vy = dy / elapsed
      drag.x = event.clientX
      drag.y = event.clientY
      drag.time = event.timeStamp
      schedule()
      return
    }

    if (event.pointerType === 'touch') return
    const index = hitTest(event.clientX, event.clientY)
    const changed = index !== state.hovered
    state.hovered = index
    if (changed) syncActive()
    if (index >= 0) updateTooltip(index, event.clientX, event.clientY)
    else hideTooltip()
  })

  canvas.addEventListener('pointerup', (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return
    const { vx, vy, scale, moved } = drag
    finishPointerWithVelocity(event, { vx, vy, scale, moved })
  })

  canvas.addEventListener('pointercancel', (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return
    drag = null
    canvas.classList.remove('is-dragging')
    hideTooltip()
    schedule()
  })

  // The glide needs the last drag sample, so pointerup is handled here while
  // the drag object is still alive.
  function finishPointerWithVelocity(event, sample) {
    const pointerType = drag.pointerType
    const recent = event.timeStamp - drag.time < 70
    const speed = Math.hypot(sample.vx, sample.vy)
    try {
      canvas.releasePointerCapture(event.pointerId)
    } catch {
      /* ignore */
    }
    drag = null
    canvas.classList.remove('is-dragging')

    if (!sample.moved) {
      const index = hitTest(event.clientX, event.clientY)
      if (index >= 0) state.selected = state.selected === index ? -1 : index
      else state.selected = -1
      if (state.selected >= 0) hideHint()
      if (pointerType !== 'touch') {
        state.hovered = index
        if (index >= 0) updateTooltip(index, event.clientX, event.clientY)
        else hideTooltip()
      }
      syncActive()
      schedule()
      return
    }

    if (!reducedMotion.matches && recent && speed > 0.25) {
      const travel = Math.min(8, (speed - 0.25) * 42 * sample.scale)
      glide = {
        fromRotation: state.rotation,
        fromElevation: state.elevation,
        turn: (-sample.vx / speed) * travel,
        tilt: (sample.vy / speed) * travel * 0.55,
        start: performance.now(),
        duration: 190
      }
    }
    schedule()
  }

  canvas.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'touch' || drag) return
    state.hovered = -1
    hideTooltip()
    syncActive()
  })

  canvas.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return
    state.hovered = hitTest(event.clientX, event.clientY)
    syncActive()
  })

  // Clicking anywhere outside the terrain widget unpins the selected day.
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (state.selected < 0) return
      if (event.target === canvas) return
      if (event.target.closest?.('.terrain-panel')) return
      state.selected = -1
      state.hovered = -1
      hideTooltip()
      hidePointerClass()
      syncActive()
    },
    true
  )

  function hidePointerClass() {
    canvas.classList.remove('is-pointing')
  }

  // ---------------------------------------------------------------------------
  // Keyboard exploration
  // ---------------------------------------------------------------------------
  canvas.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (!view) return
    const current =
      state.selected >= 0 ? state.selected : state.hovered >= 0 ? state.hovered : -1
    const last = view.days.length - 1
    let next = null

    if (event.key === 'Escape') {
      state.selected = -1
      state.hovered = -1
      hideTooltip()
      syncActive()
      return
    }

    const steps = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }
    if (event.key in steps) {
      if (current < 0) {
        next = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? last : 0
      } else {
        next = current + steps[event.key]
      }
    } else if (event.key === 'Home') {
      next = 0
    } else if (event.key === 'End') {
      next = last
    } else {
      return
    }

    event.preventDefault()
    state.hovered = -1
    state.selected = clamp(next, 0, last)
    hideTooltip()
    hideHint()
    syncActive()
  })

  // ---------------------------------------------------------------------------
  // Chart toolbar
  // ---------------------------------------------------------------------------
  logButton.addEventListener('click', () => {
    state.logOn = !state.logOn
    logButton.setAttribute('aria-pressed', String(state.logOn))
    logButton.classList.toggle('is-active', state.logOn)
    animateLog(state.logOn ? 1 : 0)
    syncResetButton()
    schedule()
  })

  flatButton.addEventListener('click', () => {
    state.flatOn = !state.flatOn
    flatButton.setAttribute('aria-pressed', String(state.flatOn))
    flatButton.classList.toggle('is-active', state.flatOn)
    animateHeight(state.flatOn ? 0 : DEFAULTS.heightScale)
    syncResetButton()
    schedule()
  })

  resetButton.addEventListener('click', () => {
    if (resetButton.disabled) return
    glide = null
    drag = null
    state.selected = -1
    state.hovered = -1
    state.flatOn = false
    state.logOn = false
    state.active = -1
    hideTooltip()
    hidePointerClass()
    canvas.classList.remove('is-dragging')
    syncToggleButtons()
    updateReadout()

    if (reducedMotion.matches) {
      heightTween = null
      logTween = null
      cameraTween = null
      state.heightScale = DEFAULTS.heightScale
      state.logMix = DEFAULTS.logMix
      state.rotation = DEFAULTS.rotation
      state.elevation = DEFAULTS.elevation
    } else {
      const now = performance.now()
      const turn = ((DEFAULTS.rotation - state.rotation + 540) % 360) - 180
      cameraTween = {
        fromRotation: state.rotation,
        toRotation: state.rotation + turn,
        fromElevation: state.elevation,
        toElevation: DEFAULTS.elevation,
        start: now,
        duration: 520,
        ease: easeInOutCubic
      }
      heightTween = {
        from: state.heightScale,
        to: DEFAULTS.heightScale,
        start: now,
        duration: 500,
        ease: easeInOutCubic
      }
      logTween = {
        from: state.logMix,
        to: DEFAULTS.logMix,
        start: now,
        duration: 320,
        ease: easeInOutCubic
      }
    }
    syncResetButton()
    schedule()
  })

  // ---------------------------------------------------------------------------
  // Motion preferences, observers
  // ---------------------------------------------------------------------------
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return
    if (heightTween) {
      state.heightScale = heightTween.to
      heightTween = null
    }
    if (logTween) {
      state.logMix = logTween.to
      logTween = null
    }
    if (cameraTween) {
      state.rotation = normalizeDegrees(cameraTween.toRotation)
      state.elevation = cameraTween.toElevation
      cameraTween = null
    }
    glide = null
    syncResetButton()
    schedule()
  })

  const resizeObserver = new ResizeObserver(resizeCanvas)
  resizeObserver.observe(stage)
  window.addEventListener('resize', resizeCanvas)
  window.addEventListener('scroll', hideTooltip, { passive: true })
  resizeCanvas()
  syncToggleButtons()
  updateReadout()
  setView(initialView)

  return {
    setView,
    getViewKey: () => view?.key
  }
}
