import type { Hook, PromptAutocompleteSuggestion, Register, ThemeSetArgs } from 'claude-code'

import { buildPreset, COMMAND_WORDS, DEFAULT_PRESET, OFF_WORD, PRESET_NAMES, PRESETS, wordKey } from './presets.js'
import type { PresetName } from './presets.js'

// Runenir theme for the Claude desktop and mobile apps.
// Colours and the options live in presets.ts.  This file applies the chosen
// option, draws the background, and adds the /runenir command to switch.

const COMMAND = 'runenir' //  the slash command's name, without the slash
const STORE_KEY = 'preset' // $.store keeps the choice across sessions
const OFF_KEY = 'off' //       true after /runenir off, until a colour is picked

// $.store is shared by every open session, but a theme belongs to one
// session.  So this session value ($.state, see types/index.d.ts) records
// which Runenir colour this session shows, or null for the app's own look.
const SHOWN = { plugin: 'runenir-theme', key: 'shown' } as const

// /runenir off and /runenir <colour> in one session reach every open session.
// The mod API has no "store changed" event, so each session checks the shared
// setting this often and repaints or clears itself to match (see nextStep).
// Each check is one read of this session's value and two small store reads.
// (Checked 2026-12-02: a running session's $.store.get sees another session's
// write, no restart needed.)
// Runenir assumes only two looks exist: the app's own and Runenir's.  Other
// mods' themes are not supported (Ben, 2026-12-02), so clearing a session
// never has to ask whose theme it shows.
const WATCH_MS = 2000

// What a session should do to match the shared setting.  Pure, so the tests
// call it directly.
//   shown: what this session shows now (a colour, or null for the app's look)
//   off:   the shared off setting
//   saved: the shared colour (already checked; undefined means the default)
// Answers 'none', 'clear', or the colour to paint.
export function nextStep(shown: PresetName | null, off: boolean, saved: PresetName | undefined): 'none' | 'clear' | PresetName {
  if (off) {
    return shown === null ? 'none' : 'clear'
  }
  const wanted = saved ?? DEFAULT_PRESET
  return shown === wanted ? 'none' : wanted
}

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
//
// Light and dark: the app tells the scene which mode it shows through
// prefers-color-scheme (checked live 2026-12-02: it switches with no redraw).
// The plain markup is the dark fade; light mode swaps the ground and shows
// a second fade instead.  A surface that ignored the media query would draw
// the dark fade under light-mode text, so check each surface (the phone is
// untested).
//
// In light mode the desktop app lays its own light grey over the chat and
// lets only about a fifth of the background through (measured from
// screenshots 2026-12-02; dark mode lets it all through).  So the light fade
// starts strong: at full strength it read like dark mode's fade, which was
// a bit much (checked live 2026-12-02), so it starts at 75%.  If the app ever
// drops that cover, lower this.
const LIGHT_FADE_TOP = 0.75
function fadeSvg(ground: string, glow: string, lightGround: string, lightGlow: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="none">
  <style>
    .g { fill: ${ground} }
    .fl { opacity: 0 }
    @media (prefers-color-scheme: light) {
      .g { fill: ${lightGround} }
      .fd { opacity: 0 }
      .fl { opacity: 1 }
    }
  </style>
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      ${easedStops(glow, Math.min(1, FADE_TOP), 0.55)}
    </linearGradient>
    <linearGradient id="fadeLight" x1="0" y1="0" x2="0" y2="1">
      ${easedStops(lightGlow, LIGHT_FADE_TOP, 0.55)}
    </linearGradient>
    ${grainFilter(GRAIN / SEEN)}
  </defs>
  <g filter="url(#grain)">
    <rect class="g" width="1600" height="1000" fill="${ground}"/>
    <rect class="fd" width="1600" height="1000" fill="url(#fade)"/>
    <rect class="fl" width="1600" height="1000" fill="url(#fadeLight)" opacity="0"/>
  </g>
</svg>`
}

// Runenir's corner glow (dark only: parked, see BACKDROP) (--runenir-page-glow): a soft light in the top-left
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
  const key = wordKey(v)
  return isPreset(key) ? key : undefined
}

// Typeahead rows for the word being typed after /runenir.  Pure, so the tests
// call it directly too.
//   text:  the whole prompt box
//   start: where the word being typed begins
//   token: the word being typed so far (never empty)
// Only the first word after the command gets rows: /runenir takes one word,
// so a second word, or any other prompt, gets none.  Judged from the text
// before the word, so the rest of the box (after the cursor) doesn't matter.
const FIRST_WORD = new RegExp(`^/${COMMAND}\\s+$`)
export function suggest(text: string, start: number, token: string): PromptAutocompleteSuggestion[] {
  if (!FIRST_WORD.test(text.slice(0, start))) {
    return []
  }
  // Compared the way the command reads a word, so "Rose-Q" offers rosequartz.
  const typed = wordKey(token)
  return COMMAND_WORDS
    .filter(w => w.word.startsWith(typed))
    .map(w => ({ text: w.word, description: w.description }))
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
  // Recorded whatever set() answered: at session start it often says "not
  // drawn" even though the theme appears (see above).
  await $.state.set(SHOWN, name)
  $.ui.status(undefined)
}

// Back to the app's own look in this session.  $.theme.clear() also drops
// the colours the app saved for this theme, in Light and in Dark (checked
// live 2026-12-02), so nothing is left behind.
async function clearHere($: Parameters<Hook<'session.start'>>[0]) {
  await $.theme.clear()
  await $.state.set(SHOWN, null)
}

// What this session shows now.  Never written (a new session) or a name this
// version doesn't know: treated as the app's own look.
async function shownHere($: Parameters<Hook<'session.start'>>[0]): Promise<PresetName | null> {
  const { value } = await $.state.get(SHOWN)
  return toPreset(value) ?? null
}

// One check: read the shared setting and repaint or clear this session to
// match.  Clearing every session matters because the app keeps one saved
// copy of a mod's colours: any session still in Runenir colours saves them
// again, and a session with no theme then shows that copy.
async function matchShared($: Parameters<Hook<'session.start'>>[0]) {
  const off = (await $.store.get(OFF_KEY)) === true
  const saved = toPreset(await $.store.get(STORE_KEY))
  const step = nextStep(await shownHere($), off, saved)

  if (step === 'clear') {
    await clearHere($)
  } else if (step !== 'none') {
    await apply($, step)
  }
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
      return <Svg source={fadeSvg(p.ground, p.glow, p.lightGround, p.lightGlow)} alt={`${p.label} background, richer at the top`} />
    }

    return <Svg source={glowSvg(p.ground, p.glow)} alt={`Soft ${p.label.toLowerCase()} glow in the top-left corner`} />
  })

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: COMMAND,
      description: 'Change the Runenir theme colour',
      argumentHint: COMMAND_WORDS.map(w => w.word).join(' | '),
    })

    // On: paint the saved colour, even if this session already shows it
    // ($.state outlives a reload of this mod, but the theme may not: a mod
    // that unloads takes its theme with it).  Off: set no theme, so the app
    // keeps its own look.  A session that still shows Runenir after a reload
    // while off (shown is still a colour) is cleared by the first check below.
    if ((await $.store.get(OFF_KEY)) !== true) {
      const saved = toPreset(await $.store.get(STORE_KEY))
      await apply($, saved ?? DEFAULT_PRESET)
    }

    // Another session's /runenir off or /runenir <colour> reaches this one
    // at the next check.  A reload stops this timer, and session.start
    // starts a new one.
    $.clock.every(WATCH_MS, () => matchShared($))

    return next(e)
  })

  // /runenir           -> lists the options, marks the current one
  // /runenir ruby      -> switches to Ruby in every open session and remembers it
  // /runenir off       -> back to the app's own look in every open session
  // Typeahead: while a word is typed after /runenir, rows offer the words
  // that fit, each with a short description.  The app's own rows come first
  // and stay; these are added beneath them.  The app asks only once a letter
  // is typed (the word at the cursor is never empty), so nothing shows right
  // after the space.  Any failure keeps the app's rows as they were: a hint
  // must never get in the way of typing.
  on('prompt.autocomplete', async ($, e, next) => {
    const before = await next(e)
    try {
      const mine = suggest(e.text, e.start, e.token)
      return mine.length > 0 ? { suggestions: [...before.suggestions, ...mine] } : before
    } catch {
      return before
    }
  })

  // The name is written out here rather than read from COMMAND: `claude
  // plugin validate` only recognises a hook as answering this mod's own
  // command when the matcher spells the name, and otherwise lists it as one
  // that can refuse commands.  Keep it the same as COMMAND.
  on('command.run', { command: 'runenir' }, async ($, e) => {
    const typed = e.args.trim()
    const wanted = toPreset(typed)
    const current = toPreset(await $.store.get(STORE_KEY)) ?? DEFAULT_PRESET
    const isOff = (await $.store.get(OFF_KEY)) === true

    if (typed === '') {
      const list = PRESET_NAMES.map(n => `${!isOff && n === current ? '●' : '○'} ${PRESETS[n].label}`).join('\n')

      return { text: `Runenir colour${isOff ? ' (off)' : ''}\n${list}\n\n/runenir <name> to change, /runenir off for the app's own look` }
    }

    // The colour stays remembered for the next /runenir <name>.  Other open
    // sessions clear at their next check.
    if (wordKey(typed) === OFF_WORD) {
      // Already off here and everywhere: say so.  The store saying off isn't
      // enough: another session may have turned Runenir off while this one
      // still shows it (within the 2 seconds before its check), so clear.
      if (isOff && (await shownHere($)) === null) {
        return { text: 'Runenir is already off.  /runenir <name> turns it back on.' }
      }
      await $.store.set(OFF_KEY, true)
      await clearHere($)

      return { text: 'Runenir off.  /runenir <name> turns it back on.' }
    }

    if (wanted === undefined) {
      return { text: `No colour "${typed}".  Options: ${PRESET_NAMES.map(n => PRESETS[n].label).join(', ')}, or off` }
    }

    await $.store.set(STORE_KEY, wanted)
    await $.store.set(OFF_KEY, false)
    await apply($, wanted)

    return { text: `Runenir colour: ${PRESETS[wanted].label}` }
  })
}
