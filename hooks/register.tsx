import type { Hook, Register, ThemeSetArgs } from 'claude-code'

import { buildPreset, DEFAULT_PRESET, PRESET_NAMES, PRESETS } from './presets.js'
import type { PresetName } from './presets.js'

// Runenir theme for the Claude desktop and mobile apps.
// Colours and the options live in presets.ts.  This file applies the chosen
// option, draws the corner glow, and adds the /runenir command to switch.

const STORE_KEY = 'preset' // $.store keeps the choice across sessions
const SHOW_GLOW = false // the corner glow; off while its banding is unsolved (see apply)

// Runenir's corner glow (--runenir-page-glow): a soft light in the top-left
// corner over the ground colour.  The app's own gradient option can only
// centre a radial gradient, so the glow is a still SVG "scene" instead:
// no animation, nothing loaded, no script.
// Strength: 60% at the corner, gone at 75% of the radius.
// xMinYMin slice pins the corner to the top-left on any window shape.
//
// Soft fade: the strength follows an S-curve (smoothstep) instead of a straight
// line, so there is no visible ring where the glow reaches zero.
const FADE_STOPS = 9
function fadeStops(glow: string): string {
  return Array.from({ length: FADE_STOPS }, (_, i) => {
    const t = i / (FADE_STOPS - 1)
    const strength = 0.6 * (1 - t * t * (3 - 2 * t))
    return `<stop offset="${(t * 0.75).toFixed(4)}" stop-color="${glow}" stop-opacity="${strength.toFixed(4)}"/>`
  }).join('\n      ')
}

// Grain (dithering): a dark glow spans only about 25 shades across the window,
// so each shade showed as a flat vertical stripe.  Fine noise nudges each pixel
// up or down by about one shade, which blends the stripe edges.  It pushes up
// as much as down (K/2 either way), so the average colour, and the match with
// the solid panels, stays the same.  Measured on all nine colours: widest flat
// stripe 8 to 9 px (was hundreds), ground colour unchanged.
const GRAIN = 0.03
function glowSvg(ground: string, glow: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMinYMin slice">
  <defs>
    <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1100" gradientTransform="scale(1 0.6364)">
      ${fadeStops(glow)}
    </radialGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" stitchTiles="stitch" result="noise"/>
      <feColorMatrix in="noise" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="grey"/>
      <feComposite in="SourceGraphic" in2="grey" operator="arithmetic" k1="0" k2="1" k3="${GRAIN}" k4="${-GRAIN / 2}"/>
    </filter>
  </defs>
  <g filter="url(#grain)">
    <rect width="1600" height="1000" fill="${ground}"/>
    <rect width="1600" height="1000" fill="url(#glow)"/>
  </g>
</svg>`
}

const isPreset = (v: unknown): v is PresetName => typeof v === 'string' && v in PRESETS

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

  // Panels over the glow (the strip behind the message box) are painted solid
  // in the ground colour, so they match the page instead of showing as a
  // lighter box.  Solid and unblurred, as Runenir Plain does.
  // shortcut: the glow is off (SHOW_GLOW) because it still showed vertical
  // banding in the desktop app after the grain fix; with no backdrop the app
  // paints its own page in the theme's ground colour.  Turn it back on once
  // the banding is solved.
  const look: ThemeSetArgs = SHOW_GLOW
    ? { colors: p.theme, backdrop: { scene: `runenir-${name}`, glass: { blur: 0, tint: p.ground, opacity: 1 } } }
    : { colors: p.theme }
  // No status line: at session start the app often isn't attached yet, so the
  // result says "not drawn" even though the theme appears a moment later.
  await $.theme.set(look)
  $.ui.status(undefined)
}

export const register: Register = on => {
  // Draws the corner glow for whichever option is on.  Terminal and editors have no backdrop.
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
