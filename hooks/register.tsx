import type { Hook, Register, ThemeSetArgs } from 'claude-code'

import { buildPreset, DEFAULT_PRESET, PRESET_NAMES, PRESETS } from './presets.js'
import type { PresetName } from './presets.js'

// Runenir theme for the Claude desktop and mobile apps.
// Colours and the options live in presets.ts.  This file applies the chosen
// option, draws the background, and adds the /runenir command to switch.

const STORE_KEY = 'preset' // $.store keeps the choice across sessions

// Which background Runenir draws behind the app:
//   'fade': the gem's ground colour, a little richer at the top and fading to
//           plain ground about halfway down; chat and sidebar both show it.
//   'glow': Runenir's original corner glow, panels painted solid.
// shortcut: 'glow' is parked because it showed vertical banding in the
// desktop app even after the grain fix.  Revisit once 'fade' is checked.
const BACKDROP: 'fade' | 'glow' = 'fade'

// Strength along a gradient follows an S-curve (smoothstep) instead of a
// straight line, so there is no visible edge where it reaches zero.
// `max` is the strength at the start, `end` where it reaches zero (0 to 1).
const FADE_STOPS = 9
function easedStops(color: string, max: number, end: number): string {
  return Array.from({ length: FADE_STOPS }, (_, i) => {
    const t = i / (FADE_STOPS - 1)
    const strength = max * (1 - t * t * (3 - 2 * t))
    return `<stop offset="${(t * end).toFixed(4)}" stop-color="${color}" stop-opacity="${strength.toFixed(4)}"/>`
  }).join('\n      ')
}

// Grain (dithering): a dark gradient spans only a handful of shades, so each
// shade can show as a flat stripe.  Fine noise nudges each pixel up or down by
// about one shade, which blends the stripe edges.  It pushes up as much as
// down (GRAIN/2 either way), so the average colour stays the same.  Measured
// on the glow in a browser: widest flat stripe 8 to 9 px (was hundreds).
const GRAIN = 0.03
const grainFilter = (k: number) => `<filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" stitchTiles="stitch" result="noise"/>
      <feColorMatrix in="noise" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="grey"/>
      <feComposite in="SourceGraphic" in2="grey" operator="arithmetic" k1="0" k2="1" k3="${k}" k4="${-k / 2}"/>
    </filter>`

// The fade: ground with the glow colour on top, easing to nothing at 55% of
// the height.  preserveAspectRatio none stretches it to any window, so the
// fade always ends at the same share of the height.
//
// The chat panels are left uncovered (PANEL_COVER 0): Runenir's cover only
// reaches the middle message column, not the gutters beside it, so any cover
// made the gutters brighter than the column (tried at 75%: bright red sides).
// The app's sidebar lays its own layer over the background and lets only
// about 25% through, which a theme can't change.  So the fade is set a little
// stronger than the plain look (25%, was 15%) to give the sidebar a faint fade
// too.  On Ruby: chat top about #270e10, sidebar top about #170a0a, both plain
// ground #130808 from halfway down.
const PANEL_COVER = 0
const SEEN = 1 - PANEL_COVER // the share of the background that shows through
const FADE_TOP = 0.25 / SEEN // the glow colour's strength at the top, before cover
function fadeSvg(ground: string, glow: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="none">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      ${easedStops(glow, Math.min(1, FADE_TOP), 0.55)}
    </linearGradient>
    ${grainFilter(GRAIN / SEEN)}
  </defs>
  <g filter="url(#grain)">
    <rect width="1600" height="1000" fill="${ground}"/>
    <rect width="1600" height="1000" fill="url(#fade)"/>
  </g>
</svg>`
}

// Runenir's corner glow (--runenir-page-glow): a soft light in the top-left
// corner over the ground colour.  The app's own gradient option can only
// centre a radial gradient, so the glow is a still SVG "scene" instead:
// no animation, nothing loaded, no script.
// Strength: 60% at the corner, gone at 75% of the radius.
// xMinYMin slice pins the corner to the top-left on any window shape.
function glowSvg(ground: string, glow: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMinYMin slice">
  <defs>
    <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1100" gradientTransform="scale(1 0.6364)">
      ${easedStops(glow, 0.6, 0.75)}
    </radialGradient>
    ${grainFilter(GRAIN)}
  </defs>
  <g filter="url(#grain)">
    <rect width="1600" height="1000" fill="${ground}"/>
    <rect width="1600" height="1000" fill="url(#glow)"/>
  </g>
</svg>`
}

const isPreset =(v: unknown): v is PresetName => typeof v === 'string' && v in PRESETS

// "Rose Quartz", "rose-quartz" and "rosequartz" all mean rosequartz.
function toPreset(v: unknown): PresetName | undefined {
  if (typeof v !== 'string') {
    return undefined
  }
  const key = v.toLowerCase().replace(/[\s_-]+/g, '')
  return isPreset(key) ? key : undefined
}

// The scene name carries the option, so the Backdrop hook knows which glow to draw.
async function apply($: Parameters<Hook<'session.start'>>[0], name: PresetName) {
  const p = buildPreset(name)
  // If the desktop app would refuse the whole theme, say so instead of failing silently.
  const unpainted = p.problems.find(line => line.startsWith("Desktop won't paint"))

  if (unpainted !== undefined) {
    $.ui.toast(unpainted)
  }

  // The glass setting decides what covers the background.  With the fade the
  // panels are left uncovered (PANEL_COVER, see fadeSvg), so the message
  // column and its gutters show one even fade.  With the glow they are solid
  // ground.
  // (Leaving the backdrop out entirely is worse: the app then paints its own
  // lighter shades, measured chat #1d1010 instead of Ruby's #130808.)
  const look: ThemeSetArgs = {
    colors: p.theme,
    backdrop: { scene: `runenir-${name}`, glass: { blur: 0, tint: p.ground, opacity: BACKDROP === 'fade' ? PANEL_COVER : 1 } },
  }
  // No status line: at session start the app often isn't attached yet, so the
  // result says "not drawn" even though the theme appears a moment later.
  await $.theme.set(look)
  $.ui.status(undefined)
}

export const register: Register = on => {
  // Draws the background (fade or glow) for whichever option is on.  Terminal and editors have no backdrop.
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }

    const scene = String((e.props as { scene?: unknown }).scene ?? '')
    const name = scene.replace(/^runenir-/, '')

    if (!isPreset(name)) {
      return next(e)
    }

    const p = buildPreset(name)
    const { Svg } = $.ui.resolve(e)

    if (BACKDROP === 'fade') {
      return <Svg source={fadeSvg(p.ground, p.glow)} alt={`${p.label} background, richer at the top`} />
    }

    return <Svg source={glowSvg(p.ground, p.glow)} alt={`Soft ${p.label.toLowerCase()} glow in the top-left corner`} />
  })

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'runenir',
      description: 'Change the Runenir theme colour',
      argumentHint: PRESET_NAMES.join(' | '),
    })

    const saved = toPreset(await $.store.get(STORE_KEY))
    await apply($, saved ?? DEFAULT_PRESET)

    return next(e)
  })

  // /runenir           -> lists the options, marks the current one
  // /runenir ruby      -> switches to Ruby and remembers it
  on('command.run', { command: 'runenir' }, async ($, e) => {
    const typed = e.args.trim()
    const wanted = toPreset(typed)
    const current = toPreset(await $.store.get(STORE_KEY)) ?? DEFAULT_PRESET

    if (typed === '') {
      const list = PRESET_NAMES.map(n => `${n === current ? '●' : '○'} ${PRESETS[n].label}`).join('\n')

      return { text: `Runenir colour\n${list}\n\n/runenir <name> to change` }
    }

    if (wanted === undefined) {
      return { text: `No colour "${typed}".  Options: ${PRESET_NAMES.map(n => PRESETS[n].label).join(', ')}` }
    }

    await $.store.set(STORE_KEY, wanted)
    await apply($, wanted)

    return { text: `Runenir colour: ${PRESETS[wanted].label}` }
  })
}
