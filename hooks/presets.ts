// Colour options for the Runenir theme.
//
// Runenir's own palette is violet: its greys are tinted violet (hue ~285) and
// its accent is violet.  Each option here keeps Runenir's exact lightness and
// strength for every colour and only turns the hue, so every option has the
// same contrast and feel as the original, just in another colour.
//
// Colours are worked in OKLCH (lightness, chroma = strength, hue), the same
// space Runenir's tokens use, then turned back into hex for the app.

import { makeColors } from './make-colors.js'

type Rgb = [number, number, number]

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const fromLinear = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function hexToOklch(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const r = toLinear(((n >> 16) & 255) / 255)
  const g = toLinear(((n >> 8) & 255) / 255)
  const b = toLinear((n & 255) / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const h = (Math.atan2(B, A) * 180) / Math.PI

  return [L, Math.hypot(A, B), h < 0 ? h + 360 : h]
}

function oklchToRgb(L: number, C: number, h: number): Rgb {
  const rad = (h * Math.PI) / 180
  const A = C * Math.cos(rad)
  const B = C * Math.sin(rad)
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

// Some hues can't be as strong as violet on a screen (bright teal, say).
// Lower the strength until the colour fits, keeping lightness and hue.
function oklchToHex(L: number, C: number, h: number): string {
  let c = C
  let rgb = oklchToRgb(L, c, h)
  while (c > 0 && rgb.some(v => v < -0.0001 || v > 1.0001)) {
    c -= 0.002
    rgb = oklchToRgb(L, c, h)
  }

  return '#' + rgb.map(v => Math.round(fromLinear(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')
}

// Turn a Runenir colour to another hue.  `strength` scales chroma (0 = grey).
function turn(hex: string, hue: number, strength = 1): string {
  const [L, C] = hexToOklch(hex)

  return oklchToHex(L, C * strength, hue)
}

// Runenir Plain colours (text flattened onto the ground).
const BASE = {
  'surface-0': '#0b0a14', //      --runenir-ground
  'surface-1': '#13111f', //      --runenir-surface
  'surface-2': '#181626', //      one step up, for panels
  'surface-3': '#1d1a2c', //      menus
  'text-primary': '#e6e4ee', //   --runenir-text-1
  'text-secondary': '#c0bdcc', // --runenir-text-2
  'text-muted': '#9491a0', //     --runenir-text-3
} as const
// Light mode.  Runenir's library has no light values yet, so these were
// picked for this theme (2026-12-02) at Catppuccin Latte's lightness steps:
// OKLCH lightness 0.905 for the page and sidebar, 0.935 for cards and side
// panes, 0.965 for panels and menus, with Runenir's violet tint and no pure
// white.  The app wants surface-0 darkest and surface-2 = surface-3 in
// light mode.  Text keeps APCA Lc 84 or more on the darkest surface, muted
// text Lc 66.9 or more.  The other options turn these exactly as they turn BASE.
const LIGHT_BASE = {
  'surface-0': '#e0deea',
  'surface-1': '#e9e8f2',
  'surface-2': '#f3f2f9',
  'surface-3': '#f3f2f9',
  'text-primary': '#21202d',
  'text-secondary': '#3e3d48',
  'text-muted': '#56555f',
} as const
// How much more of the gem's colour the light surfaces carry than LIGHT_BASE
// (OKLCH chroma times this).  At 1 they read nearly white beside the light
// fade (checked live 2026-12-02); 2 brings them to about dark mode's tint
// (chroma 0.02 to 0.03).  Lightness, and so text contrast, stays the same.
// Text colours are not scaled.
const LIGHT_TINT = 2
const ACCENT = '#a48bff' // --runenir-accent
const GLOW = '#3b2f68' //   the corner glow, a little stronger than --runenir-page-glow

// The options, named after gemstones.  `hue` is the only thing that changes
// (OKLCH degrees); every option keeps Runenir's own lightness and strength.
// `hint` is the dim line beside the name in the /runenir typeahead.
// Amethyst is Runenir exactly.  Onyx is plain grey with a slate accent and glow.
// Note: Emerald's hue sits next to the success green (Runenir's own warning
// about emerald accents), so "done" ticks read close to the accent there.
export const PRESETS = {
  amethyst: { label: 'Amethyst', hint: 'Violet', hue: null, greys: 1 },
  sapphire: { label: 'Sapphire', hint: 'Blue', hue: 237.3, greys: 1 },
  turquoise: { label: 'Turquoise', hint: 'Teal', hue: 182.5, greys: 1 },
  emerald: { label: 'Emerald', hint: 'Green', hue: 162.5, greys: 1 },
  citrine: { label: 'Citrine', hint: 'Yellow', hue: 86.0, greys: 1 },
  sunstone: { label: 'Sunstone', hint: 'Orange', hue: 47.6, greys: 1 },
  ruby: { label: 'Ruby', hint: 'Red', hue: 16.4, greys: 1 },
  rosequartz: { label: 'Rose Quartz', hint: 'Pink', hue: 349.8, greys: 1 },
  onyx: { label: 'Onyx', hint: 'Grey', hue: null, greys: 0 },
} as const

export type PresetName = keyof typeof PRESETS
export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[]
export const DEFAULT_PRESET: PresetName = 'amethyst'

// Every word /runenir takes, in the order the typeahead offers them: the
// colours, then off.  The command's parser, its argument hint and the
// typeahead all read this one list, so a new colour or word shows up in all
// three at once.  /runenir takes one word, so there is nothing after these.
export const OFF_WORD = 'off'
export const COMMAND_WORDS: readonly { word: string; description: string }[] = [
  ...PRESET_NAMES.map(name => ({
    word: name,
    description: name === DEFAULT_PRESET ? `${PRESETS[name].hint} (default)` : PRESETS[name].hint,
  })),
  { word: OFF_WORD, description: "App's own look" },
]

// How a typed word is compared with the list: case, spaces, dashes and
// underscores don't count, so "Rose Quartz", "rose-quartz" and "rosequartz"
// all mean rosequartz.
export const wordKey = (typed: string): string => typed.toLowerCase().replace(/[\s_-]+/g, '')

export function buildPreset(name: PresetName) {
  const p = PRESETS[name]
  const [, , baseHue] = hexToOklch(BASE['surface-0'])
  const hue = p.hue ?? baseHue
  // Every grey of one mode, turned to this option's hue (Amethyst as is).
  const greys = <K extends string>(base: Record<K, string>) =>
    Object.fromEntries(
      Object.entries<string>(base).map(([k, hex]) => [k, name === 'amethyst' ? hex : turn(hex, hue, p.greys)]),
    ) as Record<K, string>
  const anchors = greys(BASE)
  // Light surfaces get LIGHT_TINT more colour (Amethyst too); light text as is.
  const lightAnchors = Object.fromEntries(
    Object.entries(greys(LIGHT_BASE)).map(([k, hex]) => [k, k.startsWith('surface') ? turn(hex, hue, LIGHT_TINT) : hex]),
  ) as Record<keyof typeof LIGHT_BASE, string>
  const onyx = name === 'onyx'
  const accent = name === 'amethyst' ? ACCENT : onyx ? '#94a3b8' : turn(ACCENT, hue)
  const glow = name === 'amethyst' ? GLOW : onyx ? '#334155' : turn(GLOW, hue)
  // Light mode's fade uses the gem's accent itself.  A pale glow (tried
  // #d9d0ff, 2026-12-02) only darkened the top by OKLCH lightness 0.02, under
  // half of dark mode's 0.05, and read as no fade at all.  How strong it is
  // lives in register.tsx (LIGHT_FADE_TOP).
  const lightGlow = accent

  // Both halves, so the app follows its Light / Dark setting.  (Until
  // 2026-12-02 this was `only: 'dark'`, which held the app in Dark.)
  const { theme, problems } = makeColors({
    label: `Runenir ${p.label}`,
    roles: {
      accent,
      danger: '#fe5166', //  --runenir-danger-text
      success: '#35d399', // --runenir-status-success
      warning: '#fbbf25', // --runenir-status-warning
      pro: '#60a5fa', //     --runenir-status-info
    },
    light: { gray: { anchors: lightAnchors } },
    dark: { gray: { anchors } },
  })

  // ground / glow: the background fade in dark mode (the page colour under a
  // richer top).  lightGround / lightGlow: the same in light mode, on the
  // lightest grey so the chat column is the lightest part of the window.
  return {
    label: p.label,
    theme,
    problems,
    ground: anchors['surface-0'],
    glow,
    lightGround: lightAnchors['surface-2'],
    lightGlow,
  }
}
