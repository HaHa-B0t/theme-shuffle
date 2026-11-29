import { expect, test } from 'claude-code/testing'

const CARD = {
  plugin: 'theme-shuffle',
  surface: 'desktop',
  component: 'Pane',
  requestId: 'theme-shuffle-card',
  props: {
    title: 'Theme shuffle',
    isFocused: true,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

test('list opens the card as a panel beside the chat and prints no theme list', async ($, on) => {
  const opened: unknown[] = []
  on('ui.open', (_, e) => {
    opened.push(e)
    return { value: { isPlaced: true } }
  })
  const { text } = await $.command.run({ command: 'theme-shuffle', args: 'list' })
  expect(text).toBe('Theme shuffle panel is open beside the chat.')
  expect(opened).toMatchObject([{ id: 'theme-shuffle-card' }])
  const ui = await $.ui.mount(CARD)
  expect(await ui.find({ type: 'Button', key: 'close' })).toBeDefined()
  await ui.unmount()
})

test('where no panel can be drawn, list puts the card above the prompt', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: false, reason: 'no surface' } }))
  const { text } = await $.command.run({ command: 'theme-shuffle', args: 'list' })
  expect(text).toBe('Theme shuffle card is open above the prompt.')
})

test('Preview counts down with Stop preview and no picture; Hold puts the card away', async ($, on) => {
  const set: string[] = []
  const toasts: string[] = []
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get((e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store.set(key, value)
    return { value: undefined }
  })
  on('theme.set', (_, e) => {
    const scene = (e.backdrop as { scene?: string } | undefined)?.scene
    if (scene !== undefined) set.push(scene)
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  let cleared = 0
  on('theme.clear', () => { cleared += 1; return { value: { isDrawn: true, requestId: 'clear' } } })
  on('clock.every', () => ({ value: {} }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('ui.toast', (_, e) => { toasts.push(String((e as { text?: unknown }).text)); return { value: undefined } })
  const closed: string[] = []
  on('ui.close', (_, e) => { closed.push(String((e as { id?: unknown }).id)); return { value: undefined } })

  // Stands for the engine beneath: a put-away card draws nothing.
  on('ui.render', ($$, e) => {
    const { Box } = $$.ui.resolve(e)
    return <Box key="none" />
  })
  const ui = await $.ui.mount(CARD)
  expect(await ui.find({ type: 'Button', key: 'preview-snowdrift' })).toBeDefined()
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()

  await ui.press({ key: 'preview-snowdrift' })
  expect((await ui.find({ type: 'Text', text: /Previewing Snowdrift/ }))?.text).toMatch(/^Previewing Snowdrift: back in ([1-9]|1[0-9]|20)s$/)
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  expect((await ui.find({ type: 'Button', key: 'preview-snowdrift' }))?.props.label).toBe('Previewing')

  await ui.press({ key: 'stop-preview' })
  expect(await ui.find({ type: 'Button', key: 'stop-preview' })).toBeUndefined()
  // Nothing shared to go back to here, so the preview hands the window back to the app's own look.
  expect(cleared).toBe(1)

  await ui.press({ key: 'hold-aurora' })
  expect(toasts).toEqual(['Holding Aurora in every session.'])
  expect(store.get('settings')).toMatchObject({ on: true, hold: true })
  expect(store.get('current')).toMatchObject({ id: 'aurora' })
  // Hold puts the card away: the panel closes.
  expect(closed).toEqual(['theme-shuffle-card'])
  await ui.unmount()
})

test('cursor off turns only the mouse effects off, and cursor on brings them back', async ($, on) => {
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get((e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store.set(key, value)
    return { value: undefined }
  })
  const off = await $.command.run({ command: 'theme-shuffle', args: 'cursor off' })
  expect(off.text).toContain('Mouse effects are off')
  expect(store.get('settings')).toMatchObject({ on: true, mouse: false })
  const back = await $.command.run({ command: 'theme-shuffle', args: 'mouse on' })
  expect(back.text).toContain('Mouse effects are on')
  expect(store.get('settings')).toMatchObject({ on: true, mouse: true })
})
