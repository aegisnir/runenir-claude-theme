// Theme tests: run with `claude plugin test .` from the repository root.
// Hooks registered here stand in for the app: they record what the theme
// asks of it (theme.set / theme.clear) and answer the saved choice.
import { expect, test } from 'claude-code/testing'
import { buildPreset, PRESET_NAMES } from '../hooks/presets.js'

// A store that lives for one test.  $.store.get / set arrive as events.
const fakeStore = (on: any, start: Record<string, unknown> = {}) => {
  const data: Record<string, unknown> = { ...start }
  on('store.get', (_: unknown, e: any) => ({ value: data[e.key] }))
  on('store.set', (_: unknown, e: any) => { data[e.key] = e.value; return { value: undefined } })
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
  const calls = fakeTheme(on)
  await start($)
  expect(calls).toEqual(['set runenir-ruby'])

  const off = await $.command.run({ command: 'runenir', args: 'off' } as any)
  expect(String((off as any)?.text ?? '')).toMatch(/Runenir off/)
  expect(calls).toEqual(['set runenir-ruby', 'clear'])
  expect(data.off).toBe(true)
  expect(data.preset).toBe('ruby')

  await start($) // next session
  expect(calls).toEqual(['set runenir-ruby', 'clear'])
})

test('/runenir <colour> after off turns it back on', async ($, on) => {
  const data = fakeStore(on, { preset: 'ruby', off: true })
  const calls = fakeTheme(on)
  await start($)
  expect(calls).toEqual([])
  await $.command.run({ command: 'runenir', args: 'sapphire' } as any)
  expect(calls).toEqual(['set runenir-sapphire'])
  expect(data.off).toBe(false)
  expect(data.preset).toBe('sapphire')
})

test('/runenir off twice clears only once (clear() would also remove another mod theme)', async ($, on) => {
  fakeStore(on, { preset: 'ruby', off: true })
  const calls = fakeTheme(on)
  await start($)
  const again = await $.command.run({ command: 'runenir', args: 'off' } as any)
  expect(String((again as any)?.text ?? '')).toMatch(/already off/)
  expect(calls).toEqual([])
})
