// Theme tests: run with `claude plugin test .` from the repository root.
// Hooks registered here stand in for the app: they record what the theme
// asks of it (theme.set / theme.clear) and answer the saved choice.
import { expect, mock, test } from 'claude-code/testing'
import { buildPreset, PRESET_NAMES } from '../hooks/presets.js'
import { nextStep, suggest } from '../hooks/register.js'

// A store that lives for one test.  $.store.get / set arrive as events.
const fakeStore = (on: any, start: Record<string, unknown> = {}) => {
  const data: Record<string, unknown> = { ...start }
  on('store.get', (_: unknown, e: any) => ({ value: data[e.key] }))
  on('store.set', (_: unknown, e: any) => { data[e.key] = e.value; return { value: undefined } })
  return data
}
// This session's $.state, which the app keeps per session.  A new
// fakeState stands for another open session.  $.state.get / set arrive as
// events too; a value never written is undefined at version 0.
const fakeState = (on: any, start: Record<string, unknown> = {}) => {
  const data: Record<string, unknown> = { ...start }
  let version = 0
  on('state.get', (_: unknown, e: any) => ({ value: { value: data[e.key], version: e.key in data ? version : 0 } }))
  on('state.set', (_: unknown, e: any) => { data[e.key] = e.value; version += 1; return { value: { isSet: true, version } } })
  return data
}
// Records every theme call the mod makes.
const fakeTheme = (on: any) => {
  const calls: string[] = []
  on('theme.set', (_: unknown, e: any) => { calls.push(`set ${e.backdrop?.scene ?? ''}`); return { value: { isDrawn: true } } })
  on('theme.clear', () => { calls.push('clear'); return { value: undefined } })
  on('command.register', () => ({ value: undefined }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  return calls
}
const start = ($: any) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

test('every colour has a light and a dark half the desktop app will paint', () => {
  for (const name of PRESET_NAMES) {
    const p = buildPreset(name)
    expect(p.problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
    const inputs = (p.theme as any).inputs
    expect(Object.keys(inputs.light ?? {}).length).toBeGreaterThan(50)
    expect(Object.keys(inputs.dark ?? {}).length).toBeGreaterThan(50)
  }
})

test('the background fade carries both modes, dark by default', async ($) => {
  for (const name of PRESET_NAMES) {
    const p = buildPreset(name)
    const ui = await $.ui.mount({ plugin: 'runenir-theme', component: 'Backdrop', surface: 'desktop', props: { scene: `runenir-${name}` } } as any)
    const svg = String(((await ui.findAll({ type: 'Svg' })) as any[])[0]?.props?.source ?? '')
    expect(svg).toContain('@media (prefers-color-scheme: light)')
    expect(svg).toContain(`.g { fill: ${p.ground} }`)
    expect(svg).toContain(`.g { fill: ${p.lightGround} }`)
    expect(svg).toContain(`stop-color="${p.lightGlow}"`)
    expect(svg).toContain('.fl { opacity: 1 }')
    await ui.unmount()
  }
})

test('/runenir off clears the theme and keeps the colour; a new session stays off', async ($, on) => {
  const data = fakeStore(on, { preset: 'ruby' })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)
  expect(calls).toEqual(['set runenir-ruby'])
  expect(state.shown).toBe('ruby')

  const off = await $.command.run({ command: 'runenir', args: 'off' } as any)
  expect(String((off as any)?.text ?? '')).toMatch(/Runenir off/)
  expect(calls).toEqual(['set runenir-ruby', 'clear'])
  expect(data.off).toBe(true)
  expect(data.preset).toBe('ruby')
  expect(state.shown).toBe(null)

  await start($) // next session
  expect(calls).toEqual(['set runenir-ruby', 'clear'])
})

test('/runenir <colour> after off turns it back on', async ($, on) => {
  const data = fakeStore(on, { preset: 'ruby', off: true })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)
  expect(calls).toEqual([])
  await $.command.run({ command: 'runenir', args: 'sapphire' } as any)
  expect(calls).toEqual(['set runenir-sapphire'])
  expect(state.shown).toBe('sapphire')
  expect(data.off).toBe(false)
  expect(data.preset).toBe('sapphire')
})

test('a second /runenir off says already off and clears nothing', async ($, on) => {
  fakeStore(on, { preset: 'ruby' })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)
  await $.command.run({ command: 'runenir', args: 'off' } as any)
  const again = await $.command.run({ command: 'runenir', args: 'off' } as any)
  expect(String((again as any)?.text ?? '')).toMatch(/already off/)
  expect(calls).toEqual(['set runenir-ruby', 'clear'])
  expect(state.shown).toBe(null)
})

test('store off, this session never showed Runenir: /runenir off clears nothing', async ($, on) => {
  fakeStore(on, { preset: 'ruby', off: true })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($) // starts off, so Runenir sets no theme here
  const off = await $.command.run({ command: 'runenir', args: 'off' } as any)
  expect(String((off as any)?.text ?? '')).toMatch(/already off/)
  expect(calls).toEqual([])
  expect(state.shown ?? null).toBe(null)
})

test('store off from another session, this session still shows Runenir: /runenir off clears it', async ($, on) => {
  const data = fakeStore(on, { preset: 'amethyst' })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)
  expect(calls).toEqual(['set runenir-amethyst'])

  data.off = true // another open session ran /runenir off

  const off = await $.command.run({ command: 'runenir', args: 'off' } as any)
  expect(String((off as any)?.text ?? '')).toMatch(/Runenir off/)
  expect(calls).toEqual(['set runenir-amethyst', 'clear'])
  expect(state.shown).toBe(null)
})

test('a reload while off clears a session still in Runenir colours at the first check', async ($, on) => {
  const clock = mock.clock(on)
  const data = fakeStore(on, { preset: 'ruby' })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)
  data.off = true // another session turned it off
  await start($) // this mod reloads in this session; $.state survives
  expect(calls).toEqual(['set runenir-ruby']) // no clear at session start
  await clock.advance(2000)
  expect(calls).toEqual(['set runenir-ruby', 'clear'])
  expect(state.shown).toBe(null)
})

test("another session's /runenir off clears this session within a few seconds", async ($, on) => {
  const clock = mock.clock(on)
  const data = fakeStore(on, { preset: 'amethyst' })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)
  await clock.advance(5000) // store still on: nothing happens
  expect(calls).toEqual(['set runenir-amethyst'])

  data.off = true // another open session ran /runenir off
  await clock.advance(2000)
  expect(calls).toEqual(['set runenir-amethyst', 'clear'])
  expect(state.shown).toBe(null)

  await clock.advance(10000) // cleared once, not again on every check
  expect(calls).toEqual(['set runenir-amethyst', 'clear'])
})

test("an off session with no Runenir theme is left alone while off", async ($, on) => {
  const clock = mock.clock(on)
  const data = fakeStore(on, { preset: 'ruby', off: true })
  fakeState(on)
  const calls = fakeTheme(on)
  await start($) // starts off: no Runenir theme here
  data.off = true
  await clock.advance(10000)
  expect(calls).toEqual([])
})

test("another session's /runenir <colour> repaints this session", async ($, on) => {
  const clock = mock.clock(on)
  const data = fakeStore(on, { preset: 'ruby' })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)

  data.preset = 'sapphire' // another open session ran /runenir sapphire
  await clock.advance(2000)
  expect(calls).toEqual(['set runenir-ruby', 'set runenir-sapphire'])
  expect(state.shown).toBe('sapphire')

  await clock.advance(10000) // painted once, not again on every check
  expect(calls).toEqual(['set runenir-ruby', 'set runenir-sapphire'])
})

test("off then a colour in another session turns this session back on", async ($, on) => {
  const clock = mock.clock(on)
  const data = fakeStore(on, { preset: 'ruby' })
  const state = fakeState(on)
  const calls = fakeTheme(on)
  await start($)

  data.off = true // another session: /runenir off
  await clock.advance(2000)
  expect(calls).toEqual(['set runenir-ruby', 'clear'])

  data.off = false // then /runenir emerald there
  data.preset = 'emerald'
  await clock.advance(2000)
  expect(calls).toEqual(['set runenir-ruby', 'clear', 'set runenir-emerald'])
  expect(state.shown).toBe('emerald')
})

test("off then a colour within one check still reaches this session", async ($, on) => {
  const clock = mock.clock(on)
  const data = fakeStore(on, { preset: 'ruby' })
  const calls = fakeTheme(on)
  fakeState(on)
  await start($)

  data.off = true // both before this session's next check
  data.off = false
  data.preset = 'citrine'
  await clock.advance(2000)
  expect(calls).toEqual(['set runenir-ruby', 'set runenir-citrine'])
})

test("a session started while off turns on when another session picks a colour", async ($, on) => {
  const clock = mock.clock(on)
  const data = fakeStore(on, { preset: 'ruby', off: true })
  const calls = fakeTheme(on)
  fakeState(on)
  await start($)
  expect(calls).toEqual([])

  data.off = false
  await clock.advance(2000)
  expect(calls).toEqual(['set runenir-ruby'])
})

test('nextStep: what a session does to match the shared setting', () => {
  expect(nextStep(null, false, 'ruby')).toBe('ruby')
  expect(nextStep('ruby', false, 'ruby')).toBe('none')
  expect(nextStep('ruby', false, 'sapphire')).toBe('sapphire')
  expect(nextStep('ruby', true, 'ruby')).toBe('clear')
  expect(nextStep(null, true, 'ruby')).toBe('none')
  expect(nextStep(null, false, undefined)).not.toBe('none') // default colour
})

// Typeahead.  `ask` raises prompt.autocomplete the way the prompt box does:
// the token is the word that ends at the cursor (here, the end of the text).
const ask = ($: any, text: string) => {
  const start = text.search(/\S+$/)
  return $.prompt.autocomplete({ text, cursor: text.length, token: text.slice(start), start })
}
const words = (r: any) => r.suggestions.map((s: any) => s.text)
// Stands in for the app beneath the mod, which adds no rows of its own on
// this event (its own rows are drawn separately, above these).
const noRows = (on: any) => on('prompt.autocomplete', () => ({ suggestions: [] }))

test('typeahead: a partial colour offers the matches, with descriptions', async ($, on) => {
  noRows(on)
  const r: any = await ask($, '/runenir r')
  expect(words(r)).toEqual(['ruby', 'rosequartz'])
  expect(r.suggestions[0].description).toBe('Red')
  expect((await ask($, '/runenir am')).suggestions[0].description).toBe('Violet (default)')
  expect(words(await ask($, '/runenir o'))).toEqual(['onyx', 'off'])
  // Read the way the command reads it: case and dashes don't count.
  expect(words(await ask($, '/runenir Rose-Q'))).toEqual(['rosequartz'])
})

test('typeahead: only the first word after /runenir gets rows', async ($, on) => {
  noRows(on)
  // The command takes one word, so a second word gets nothing.
  expect(words(await ask($, '/runenir ruby s'))).toEqual([])
  // The command name itself, and look-alikes, are left to the app.
  expect(words(await ask($, '/runenir'))).toEqual([])
  expect(words(await ask($, '/runenirx r'))).toEqual([])
})

test('typeahead: other prompts get nothing added', async ($, on) => {
  noRows(on)
  expect(words(await ask($, 'make it r'))).toEqual([])
  expect(words(await ask($, '/model r'))).toEqual([])
  expect(suggest('please /runenir r', 16, 'r')).toEqual([])
})

test("typeahead: rows from beneath are kept, Runenir's added after", async ($, on) => {
  on('prompt.autocomplete', () => ({ suggestions: [{ text: 'rabbit', description: 'from beneath' }] }))
  expect(words(await ask($, '/runenir r'))).toEqual(['rabbit', 'ruby', 'rosequartz'])
  expect(words(await ask($, 'hello r'))).toEqual(['rabbit'])
})

test('every word the typeahead offers is one the command takes', async ($, on) => {
  fakeStore(on)
  fakeState(on)
  fakeTheme(on)
  noRows(on)
  const offered = words(await ask($, '/runenir ' + 'x')) // nothing starts with x
  expect(offered).toEqual([])
  const all: string[] = []
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    for (const w of words(await ask($, `/runenir ${letter}`))) all.push(w)
  }
  expect(all.sort()).toEqual([...PRESET_NAMES, 'off'].sort())
  for (const w of all) {
    const r: any = await $.command.run({ command: 'runenir', args: w } as any)
    expect(String(r?.text ?? '')).not.toMatch(/No colour/)
  }
})
