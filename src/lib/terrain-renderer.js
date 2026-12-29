/**
 * Isometric pixel terrain renderer.
 *
 * Adapted from the Canvas 2D orthographic bar renderer in
 * jasonlong/isometric-contributions (MIT, Copyright (c) 2014 Jason Long):
 * https://github.com/jasonlong/isometric-contributions/blob/main/src/renderer.js
 *
 * Changes for this project: responsive high-DPI canvases, transparent
 * compositing over a styled stage, five absolute count tiers, shared
 * linear/log scaling across years, fade-on-hover x-ray behaviour, and an
 * active-bar-last paint order. Rendering is done per-pixel into ImageData for
 * crisp isometric edges at any rotation.
 */
import { ACCENT_HEX, MAX_BAR_UNITS, MIN_BAR_UNITS, tierFor } from './stats.js'

const BASE_TILE = 15 * Math.SQRT2
const RAD = Math.PI / 180
const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1

export function createTerrainRenderer(canvas) {
  const ctx = canvas.getContext('2d')
  let width = 1
  let height = 1
  let dpr = 1
  let frame = null
  let pixels = null
  let bars = []
  let order = []
  let weeks = 1
  let tallest = MAX_BAR_UNITS
  let c = 1
  let s = 1
  let tilt = 0.5
  let half = 1
  let edge = 1
  let near = 0
  let far = 0

  function shade(rgb, delta) {
    const r = Math.max(0, (rgb >> 16) - delta)
    const g = Math.max(0, ((rgb >> 8) & 255) - delta)
    const b = Math.max(0, (rgb & 255) - delta)
    return LITTLE_ENDIAN
      ? (255 << 24) | (b << 16) | (g << 8) | r
      : (r << 24) | (g << 16) | (b << 8) | 255
  }

  // Intersect a vertical screen line with the projected tile. Shared edges
  // round identically on adjacent bars, even at fractional camera angles.
  function span(bar, px) {
    const x = px + 0.5 - bar.x
    if (x < -edge || x >= edge) return false
    const back = Math.max((-half - x * c) / s, (-half + x * s) / c)
    const front = Math.min((half - x * c) / s, (half + x * s) / c)
    near = Math.round(bar.y + front * tilt + 1e-7)
    far = Math.round(bar.y + back * tilt + 1e-7) - bar.h
    return true
  }

  // Composite only translucent faces so the bars behind them stay visible.
  function blend(pos, face, opacity) {
    const data = frame.data
    const offset = pos * 4
    const alpha = opacity + (1 - opacity) * (data[offset + 3] / 255)
    const weight = opacity / alpha
    for (let i = 0; i < 3; i++) {
      const channel = (face >>> (LITTLE_ENDIAN ? i * 8 : 24 - i * 8)) & 255
      data[offset + i] += (channel - data[offset + i]) * weight
    }
    data[offset + 3] = alpha * 255
  }

  function draw(bar, color) {
    const fading = bar.fade > 0.001
    const opacity = 1 - 0.62 * bar.fade
    const top = shade(color, 0)
    const left = shade(color, Math.round(30 + 14 * s))
    const right = shade(color, Math.round(30 - 14 * c))
    const split = bar.x + half * (c - s)
    const end = Math.min(width, Math.ceil(bar.x + edge))
    for (let x = Math.max(0, Math.floor(bar.x - edge)); x < end; x++) {
      if (!span(bar, x)) continue
      const side = x + 0.5 < split ? left : right
      const bottom = Math.min(height, near)
      const topEnd = near - bar.h
      let y = Math.max(0, far)
      let pos = y * width + x
      for (; y < bottom; y++, pos += width) {
        const face = y < topEnd ? top : side
        if (!fading) pixels[pos] = face
        else blend(pos, face, opacity)
      }
    }
  }

  function obscures(bar, target) {
    if (bar === target) return false
    if (Math.abs(bar.x - target.x) >= 2 * edge) return false
    const end = Math.min(bar.x, target.x) + edge
    for (let x = Math.floor(Math.max(bar.x, target.x) - edge); x < end; x++) {
      if (!span(target, x) || near <= far) continue
      const targetBottom = near
      if (span(bar, x) && far < targetBottom && near > far) return true
    }
    return false
  }

  function fadeBar(bar, to, now) {
    if (now === null) {
      bar.fade = to
      bar.from = to
      bar.to = to
      bar.start = 0
      return false
    }
    if (bar.to !== to) {
      bar.from = bar.fade
      bar.to = to
      bar.start = now
    }
    if (bar.fade === to) return false
    const remaining = Math.max(0, 1 - (now - bar.start) / 130)
    bar.fade = to + (bar.from - to) * remaining ** 2
    return remaining > 0
  }

  function resize(cssWidth, cssHeight, pixelRatio = 1) {
    const nextDpr = Math.min(2, Math.max(1, pixelRatio || 1))
    const nextWidth = Math.max(1, Math.round(cssWidth * nextDpr))
    const nextHeight = Math.max(1, Math.round(cssHeight * nextDpr))
    if (nextWidth === width && nextHeight === height && nextDpr === dpr && pixels) return false

    width = nextWidth
    height = nextHeight
    dpr = nextDpr
    canvas.width = width
    canvas.height = height
    frame = ctx.createImageData(width, height)
    pixels = new Uint32Array(frame.data.buffer)
    return true
  }

  /**
   * @param {Array<{date:string,count:number,week:number,weekday:number}>} coordinates
   * @param {{globalMax:number}} options
   */
  function setData(coordinates, { globalMax }) {
    const max = Math.max(1, globalMax)
    const logMax = Math.log1p(max)
    weeks = 1 + Math.max(0, ...coordinates.map((day) => day.week))
    tallest = MAX_BAR_UNITS
    bars = coordinates.map((day, id) => {
      const value = Math.max(0, Number(day.count) || 0)
      const linear = MIN_BAR_UNITS + (MAX_BAR_UNITS - MIN_BAR_UNITS) * (value / max)
      const logarithmic =
        MIN_BAR_UNITS +
        (MAX_BAR_UNITS - MIN_BAR_UNITS) * (Math.log1p(value) / (logMax || 1))
      return {
        id,
        day,
        linear,
        logarithmic,
        color: tierFor(value).hex,
        x: 0,
        y: 0,
        depth: 0,
        h: 0,
        fade: 0,
        from: 0,
        to: 0,
        start: 0
      }
    })
    order = bars.slice()
  }

  /**
   * Render a frame.
   * @param {object} options
   * @param {number} [options.rotation] degrees
   * @param {number} [options.elevation] degrees
   * @param {number} [options.heightScale] 0..1 entrance/flatten factor
   * @param {number} [options.logMix] 0 linear, 1 logarithmic
   * @param {number} [options.active] active bar index or -1
   * @param {number} [options.accent] 0xRRGGBB active bar colour
   * @param {number|null} [options.now] timestamp for fade animation; null jumps to end state
   * @returns {boolean} true while fade animations still need frames
   */
  function render(
    {
      rotation = 45,
      elevation = 30,
      heightScale = 1,
      logMix = 0,
      active = -1,
      accent = ACCENT_HEX
    } = {},
    now = null
  ) {
    if (!frame || !pixels) return false

    const cos = Math.cos(rotation * RAD)
    const sin = Math.sin(rotation * RAD)
    c = Math.max(1e-9, Math.abs(cos))
    s = Math.max(1e-9, Math.abs(sin))
    if (cos * sin < 0) [c, s] = [s, c]
    tilt = Math.sin(elevation * RAD)
    const rise = Math.cos(elevation * RAD) / Math.cos(30 * RAD)

    const tile = BASE_TILE * dpr
    const sidePad = 13 * dpr
    const topPad = 36 * dpr
    const bottomPad = 20 * dpr
    const availableWidth = Math.max(1, width - sidePad * 2)
    const availableHeight = Math.max(1, height - topPad - bottomPad)
    const footprintWidth = tile * (weeks * c + 7 * s)
    const footprintHeight = tile * (weeks * s + 7 * c) * tilt
    const maxRise = tallest * dpr * rise
    const scale = Math.min(
      1,
      availableWidth / footprintWidth,
      availableHeight / (footprintHeight + maxRise)
    )
    half = (tile * scale) / 2
    edge = half * (c + s)
    // Tall bars sit around the middle of the grid, so centring the footprint
    // (with a tiny downward bias) reads more balanced than reserving the whole
    // theoretical rise above the back edge.
    const cy = topPad + availableHeight / 2 + maxRise * scale * 0.06
    const cx = width / 2

    for (const bar of bars) {
      const { week, weekday } = bar.day
      const u = (week * 2 - weeks + 1) * half
      const v = (weekday * 2 - 6) * half
      const units = bar.linear + (bar.logarithmic - bar.linear) * logMix
      bar.x = cx + u * cos - v * sin
      bar.depth = u * sin + v * cos
      bar.y = cy + bar.depth * tilt
      bar.h = Math.round(
        (MIN_BAR_UNITS + (units - MIN_BAR_UNITS) * heightScale) * dpr * scale * rise
      )
    }

    const target = active >= 0 ? bars[active] ?? null : null
    if (target) {
      target.fade = 0
      target.from = 0
      target.to = 0
    }

    order = bars.slice()
    order.sort((a, b) => Number(a === target) - Number(b === target) || a.depth - b.depth)

    pixels.fill(0)
    let animating = false

    for (const bar of order) {
      if (bar === target) continue
      const fading = target ? fadeBar(bar, obscures(bar, target) ? 1 : 0, now) : fadeBar(bar, 0, now)
      if (fading) animating = true
      draw(bar, bar.color)
    }

    if (target) {
      const previousFade = target.fade
      target.fade = 0
      draw(target, accent)
      target.fade = previousFade
    }

    ctx.putImageData(frame, 0, 0)
    return animating
  }

  /** Hit-test in canvas pixels. Returns a bar index or -1. */
  function pick(x, y) {
    if (!order.length) return -1
    for (let i = order.length - 1; i >= 0; i--) {
      const bar = order[i]
      if (span(bar, Math.floor(x)) && y >= far && y < near) return bar.id
    }
    return -1
  }

  return { resize, setData, render, pick }
}
