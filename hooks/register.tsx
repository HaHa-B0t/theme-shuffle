// Scenes, themes and sounds are copied from the theme-examples plugin (Apache-2.0, see LICENSE).
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import { ambientFor } from './ambient'
import { checkClipsOncePerUpdate, engineIo } from './clip-check'
import {
  CUSTOM_THEMES,
  MEADOW_BLOCKS,
  MEADOW_BLOCK_SIZE,
  MEADOW_STUMP,
  PEEK_S,
  cleanBadge,
  neonCoastSvg,
  pixelMeadowSvg,
} from './custom-themes'
import type { ShuffleTheme } from './custom-themes'
import { overShader, withGlow } from './interactive'
import type { Glow } from './interactive'
import { THEMES as COPIED, sceneFault, sceneOf } from './themes'
import type { CardState, FxState, LastTheme, LiveUsage, MeadowFx } from '../types'

type Theme = ShuffleTheme
// Every theme has a sound: its own where it came with one, else a calm one from ./ambient.
const THEMES: readonly Theme[] = [...CUSTOM_THEMES, ...COPIED].map(theme =>
  theme.sound !== undefined ? theme : { ...theme, sound: ambientFor(theme.id) },
)

const PLUGIN = 'theme-shuffle'
const COMMAND = 'theme-shuffle'
const PICKER = 'theme-examples'
const CARD = 'theme-shuffle-card'
const TICK_MS = 15_000

type Pool = 'all' | 'light' | 'dark'
/**
 * on: the mod drives the backdrop. hold: it keeps the current theme everywhere instead of switching.
 * mouse: the themed cursor shape and the glow that follows the mouse over the backdrop (`/theme-shuffle cursor off`).
 * vanLogo: badge text for Neon Coast's dark van (`/theme-shuffle van <text>`), kept on this computer, never in the code.
 */
type Settings = { on: boolean; hold: boolean; minutes: number; pool: Pool; mouse: boolean; vanLogo: string }
/** The theme every session shows, and when it was picked. One record for every session and project. */
type Current = { id: string; at: number }

const SETTINGS = 'settings'
const CURRENT = 'current'
const DEFAULTS: Settings = { on: true, hold: false, minutes: 5, pool: 'all', mouse: true, vanLogo: '' }

/**
 * The standard cursor shape a theme uses over the bare backdrop. Only standard shapes are possible: the app refuses
 * the image links a custom cursor needs. Over the chat, the app's own cursors stay.
 */
function cursorFor(theme: Theme): string {
  const id = theme.id.replace(/-(night|kraft)$/, '')
  if (['star-chart', 'blueprint', 'field-lines', 'vector-range', 'braille-stars'].includes(id)) return 'crosshair'
  if (['koi-pond', 'koi-mosaic', 'duck-pond', 'ripple-tank', 'honu-lagoon', 'night-reef', 'deep-water', 'sea-sparkle'].includes(id)) {
    return 'pointer'
  }
  if (['falling-sand', 'garden-beetles', 'semicolony', 'departure-board', 'teletext-clouds', 'dither-dunes', 'pixel-meadow'].includes(id)) {
    return 'cell'
  }
  return 'default'
}

/** The mouse glow for a theme: a cool white on dark windows, a warm amber on light ones. */
function glowFor(theme: Theme): Glow {
  return theme.window === 'dark'
    ? { r: 0.78, g: 0.86, b: 1, strength: 0.32, reach: 150 }
    : { r: 1, g: 0.78, b: 0.42, strength: 0.22, reach: 150 }
}

/** A scene with its cursor shape set over the bare backdrop (a plain CSS keyword, which the app allows). */
function withCursor(source: string, cursor: string): string {
  if (cursor === 'default') return source
  return source.replace(/<\/svg>\s*$/, `<style>svg{cursor:${cursor}}</style></svg>`)
}

let ticker: Timer | undefined
let shown: string | undefined
// While a preview runs: the one-second timer that counts it down. Only this session previews; nothing is stored.
let previewEnding: Timer | undefined
const PREVIEW_SECONDS = 20

// This session's figures for live themes. A write redraws the backdrop that reads it.
const usage = atom({ plugin: 'theme-shuffle', key: 'usage' } as const, {}, { shape: 'usage-3' })
// Where the theme card shows. A write redraws the card.
const card = atom({ plugin: 'theme-shuffle', key: 'card' } as const, {}, { shape: 'card-2' })
// What a preview goes back to when shuffle is off. Session state, so it survives a hot reload (a module variable would not).
const last = atom({ plugin: 'theme-shuffle', key: 'last' } as const, {}, { shape: 'last-1' })
// Whether the mouse effects are on, copied here from the shared settings so a change redraws the backdrop.
const fx = atom({ plugin: 'theme-shuffle', key: 'fx' } as const, {}, { shape: 'fx-1' })
// Pixel Meadow's clicks (a Clawd out of a star block, the flower ducking). A write redraws the backdrop.
const meadow = atom({ plugin: 'theme-shuffle', key: 'meadow' } as const, {}, { shape: 'meadow-1' })

/** Copies the shared mouse setting into this session's atom when it differs, which redraws the backdrop. */
// A default van badge from `badge.txt` beside the plugin's manifest, if the copy has one. The org-library copy ships
// it; the public GitHub copy never does, so no name lives in the mod's code. Read at session start.
let fileBadge = ''

/** The van badge to draw: "-" means the person turned it off; else their own text, else the shipped default. */
function badgeFor(settings: Settings): string {
  if (settings.vanLogo === '-') return ''
  return settings.vanLogo !== '' ? settings.vanLogo : fileBadge
}

async function syncFx($: EngineInterface, settings: Settings): Promise<void> {
  const was: FxState = await read($, fx)
  const vanLogo = badgeFor(settings)
  if (was.mouse !== settings.mouse || (was.vanLogo ?? '') !== vanLogo) {
    await update($, fx, (): FxState => ({ mouse: settings.mouse, vanLogo }))
  }
}

/**
 * Reads the context window and the 5-hour limit, and stores them only when a whole percent changed.
 * `skiAt` stamps the update where the context grew, so Snowdrift's skier crosses once, then only on the next growth.
 */
async function refreshUsage($: EngineInterface): Promise<void> {
  const now = await $.session.usage()
  const window = now.context.window
  const context =
    now.context.percent ?? (now.context.tokens !== undefined && window > 0 ? (now.context.tokens / window) * 100 : undefined)
  const fiveHour = now.rateLimits.find(limit => limit.kind === 'five_hour')?.percentUsed
  const was: LiveUsage = await read($, usage)
  const next: LiveUsage = {
    context: context === undefined ? undefined : Math.round(context),
    fiveHour: fiveHour === undefined ? undefined : Math.round(fiveHour),
  }
  if (was.context === next.context && was.fiveHour === next.fiveHour) return
  const grew = was.context !== undefined && next.context !== undefined && next.context > was.context
  next.skiAt = grew ? await $.clock.now() : was.skiAt
  await update($, usage, () => next)
}

function themeOf(id: string | undefined): Theme | undefined {
  return THEMES.find(theme => theme.id === id)
}

function keyOf(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function themeNamed(text: string): Theme | undefined {
  const key = keyOf(text)
  return THEMES.find(theme => theme.id === key || keyOf(theme.title) === key)
}

/** Themes a typed name could mean: those whose id or title starts with it, else those that contain it. */
function themeHints(text: string): Theme[] {
  const key = keyOf(text)
  if (key === '') return []
  const starts = THEMES.filter(theme => theme.id.startsWith(key) || keyOf(theme.title).startsWith(key))
  return starts.length > 0 ? starts : THEMES.filter(theme => theme.id.includes(key) || keyOf(theme.title).includes(key))
}

function inPool(theme: Theme, pool: Pool): boolean {
  return pool === 'all' || theme.window === pool
}

/** A random theme from the pool, not `not`. Only the scene about to be shown is built to check it draws. */
function pickRandom(pool: Pool, not: string | undefined): Theme {
  let choices = THEMES.filter(theme => inPool(theme, pool) && theme.id !== not)
  while (choices.length > 0) {
    const theme = choices[Math.floor(Math.random() * choices.length)] as Theme
    if (sceneFault(theme) === undefined) return theme
    choices = choices.filter(other => other !== theme)
  }
  return THEMES[0] as Theme
}

/** The settings, or a rejection when the store can't be read. For the paths that must not guess "on". */
async function readSettings($: EngineInterface): Promise<Settings> {
  const stored = (await $.store.get(SETTINGS)) as Partial<Settings> | undefined
  return { ...DEFAULTS, ...(stored ?? {}) }
}

/** The settings, with the defaults when the store can't be read: for replies and drawing, never for the background tick. */
async function loadSettings($: EngineInterface): Promise<Settings> {
  try {
    return await readSettings($)
  } catch {
    return DEFAULTS
  }
}

/** Whether shuffle is on for blocking theme-examples; a failed read counts as off, so a person's own pick goes through. */
async function isOnForSure($: EngineInterface): Promise<boolean> {
  return (await readSettings($).catch(() => undefined))?.on === true
}

async function saveSettings($: EngineInterface, settings: Settings): Promise<void> {
  await $.store.set(SETTINGS, settings)
}

async function loadCurrent($: EngineInterface): Promise<Current | undefined> {
  try {
    return (await $.store.get(CURRENT)) as Current | undefined
  } catch {
    return undefined
  }
}

/** Puts a theme behind this session's chat, with its sound where the app takes it. */
/**
 * Puts a theme behind this session's chat, with its sound where the app takes it.
 * `mark`: set it again even if it is up, with the backdrop id ending "-<mark>", a signal other mods can watch
 * (Pixel Meadow's "clawd" tells Clawd pet a little Clawd just popped out of a star block).
 */
async function show($: EngineInterface, theme: Theme, mark?: string): Promise<void> {
  if (mark === undefined && shown === theme.id) return
  const base = {
    // The scene name goes under both names: newer apps read `scene`, older ones `id`.
    backdrop: { scene: theme.id, id: mark === undefined ? theme.id : `${theme.id}-${mark}`, glass: theme.glass },
    overrideColorScheme: theme.window,
  }
  let result: Awaited<ReturnType<EngineInterface['theme']['set']>>
  try {
    result = await $.theme.set(theme.sound === undefined ? base : { ...base, sound: theme.sound })
  } catch (error) {
    void $.ui.log(`theme-shuffle: ${theme.id} set with sound refused (or this app takes no sound): ${String(error)}`, {
      to: 'debug',
    })
    try {
      result = await $.theme.set(base)
    } catch (again) {
      // An app that takes no window kind beside the backdrop: the backdrop alone.
      void $.ui.log(`theme-shuffle: ${theme.id} set with window kind refused: ${String(again)}`, { to: 'debug' })
      result = await $.theme.set({ backdrop: base.backdrop })
    }
  }
  if (result.isDrawn === false) {
    // Not drawn: leave `shown` unset, so the next 15 s tick tries again instead of believing it is up.
    void $.ui.log(`theme-shuffle: ${theme.id} not drawn: ${result.reason}`, { to: 'debug' })
    shown = undefined
    return
  }
  shown = theme.id
}

/** Makes a theme the shared one now: the one named, or a random one from the pool. */
async function choose($: EngineInterface, settings: Settings, named?: Theme): Promise<Theme> {
  const was = await loadCurrent($)
  const theme = named ?? pickRandom(settings.pool, was?.id)
  const record: Current = { id: theme.id, at: await $.clock.now() }
  await $.store.set(CURRENT, record)
  return theme
}

/**
 * Every session runs this: when the shared theme is due, the first session to see it picks the next one;
 * every session then shows whatever the shared record names.
 */
async function sync($: EngineInterface): Promise<void> {
  // A preview owns this session's backdrop until it ends.
  if (previewEnding !== undefined) return
  // A failed read skips this tick (quietly logs it) rather than guessing "on" over a person's own theme.
  const settings = await readSettings($)
  await syncFx($, settings)
  if (!settings.on) {
    shown = undefined
    return
  }
  const current = await loadCurrent($)
  const now = await $.clock.now()
  const theme = themeOf(current?.id)
  const expired = now - (current?.at ?? 0) >= settings.minutes * 60_000
  if (theme === undefined) {
    // A theme a newer copy of this mod added: leave it be while held or until its time is up, rather than overwrite it.
    if (current !== undefined && (settings.hold || !expired)) return
    await show($, await choose($, settings))
    return
  }
  const due = !settings.hold && (!inPool(theme, settings.pool) || expired)
  await show($, due ? await choose($, settings) : theme)
}

function quietly($: EngineInterface, step: () => Promise<void>): void {
  step().catch(error => {
    void $.ui.log(`theme-shuffle: ${String(error)}`, { to: 'debug' })
  })
}

/**
 * Shown in the help and once as a toast. Backdrops stand still while the system asks apps for less motion, and show
 * only the theme's colour while Windows has transparency off: the app then draws the glass solid, over the picture.
 */
const MOTION_TIP =
  'Backdrops not moving, or only a colour? On Windows, turn on Settings > Accessibility > Visual effects > Animation effects and Transparency effects (macOS: turn off Reduce motion and Reduce transparency), then restart Claude.'

const HELP =
  `/${COMMAND} list (pick on a card) | now | hold | on | off | <minutes> | light | dark | all | cursor on|off | van <text> | <theme name>. ` +
  'Applies to every session and project. Running /custom-theme turns shuffle off so your pick works. ' +
  MOTION_TIP

/** The status in a line. `nextInMs`: time until the next switch, said only where it is known to be right. */
function describe(s: Settings, current: Theme | undefined, nextInMs?: number): string {
  if (!s.on) return `Shuffle is off; the current backdrop stays and /custom-theme can pick. /${COMMAND} on starts it again.`
  const title = current === undefined ? 'the current theme' : current.title
  if (s.hold) return `Holding ${title} in every session. /${COMMAND} on starts shuffling again.`
  const next =
    nextInMs !== undefined && current !== undefined && inPool(current, s.pool)
      ? ` Next switch in about ${Math.max(1, Math.ceil(nextInMs / 60_000))} min.`
      : ''
  return `Shuffling every ${s.minutes} min (${s.pool} themes) in every session. Now: ${title}.${next}`
}

/** Milliseconds until the shared theme is due, from the stored record. */
async function nextIn($: EngineInterface, minutes: number): Promise<number | undefined> {
  const current = await loadCurrent($)
  if (current === undefined) return undefined
  return current.at + minutes * 60_000 - (await $.clock.now())
}

/** Shows a theme everywhere. `hold`: keep it; otherwise the shuffle carries on from it. */
async function showEverywhere($: EngineInterface, theme: Theme, hold: boolean): Promise<Settings> {
  const settings = { ...(await loadSettings($)), on: true, hold }
  await saveSettings($, settings)
  await choose($, settings, theme)
  shown = undefined
  await show($, theme)
  return settings
}

type CardElements = Pick<ReturnType<EngineInterface['ui']['resolve']>, 'Box' | 'Text' | 'Button'>

/**
 * Ends a preview: back to what was there before. Shuffle on: the shared theme.
 * Shuffle off: the last theme put up in this session (by this mod or theme-examples), or the app's own look.
 */
async function endPreview($: EngineInterface): Promise<void> {
  previewEnding?.cancel()
  previewEnding = undefined
  shown = undefined
  await update($, card, (was: CardState): CardState => ({ ...was, preview: undefined, left: undefined }))
  const settings = await loadSettings($)
  const current = themeOf((await loadCurrent($))?.id)
  if (settings.on && current !== undefined) await show($, current)
  else {
    const back: LastTheme = await read($, last)
    // Stored from a theme.set hook's own input, so it is a set's attributes.
    if (back.set !== undefined) await $.theme.set(back.set as Parameters<EngineInterface['theme']['set']>[0])
    else await $.theme.clear()
  }
}

/**
 * Shows a theme behind this session's chat for 20 seconds; the card counts the seconds down.
 * It changes nothing for other sessions and stores nothing; a second preview starts the 20 seconds again.
 */
async function preview($: EngineInterface, theme: Theme): Promise<void> {
  previewEnding?.cancel()
  let left = PREVIEW_SECONDS
  previewEnding = $.clock.every(1_000, () => {
    left -= 1
    quietly($, async () => {
      if (left <= 0) await endPreview($)
      else await update($, card, (was: CardState): CardState => (was.preview === theme.id ? { ...was, left } : was))
    })
  })
  shown = undefined
  await show($, theme)
  await update($, card, (was: CardState): CardState => ({ ...was, preview: theme.id, left }))
}

/** Puts the card away: closes its panel, and takes it out of the band above the prompt. */
async function putCardAway($: EngineInterface): Promise<void> {
  await update($, card, (was: CardState): CardState => ({ inBand: false, away: true, row: was.row }))
  await $.ui.close({ id: CARD }).catch(() => undefined)
  // The app holds a theme's ambience while a panel has the window; with the panel gone, set the shared theme again
  // a moment later so its sound starts here (before, it only started on a session switch).
  $.clock.after(400, () =>
    quietly($, async () => {
      if (previewEnding !== undefined || !(await loadSettings($)).on) return
      shown = undefined
      await sync($)
    }),
  )
}

/** A pick on the card: the theme shown everywhere, and the card put away, as a menu closes on a choice. */
async function pickOnCard($: EngineInterface, theme: Theme, hold: boolean): Promise<void> {
  previewEnding?.cancel()
  previewEnding = undefined
  let wasOn: boolean
  let after: Settings
  try {
    wasOn = (await loadSettings($)).on
    after = await showEverywhere($, theme, hold)
  } catch (error) {
    void $.ui.toast(`${theme.title} could not be shown: ${String(error)}`)
    return
  }
  void $.ui.toast(
    hold
      ? `Holding ${theme.title} in every session.${wasOn ? '' : ' Theme shuffle is on again.'}`
      : wasOn
        ? `${theme.title} in every session; the shuffle carries on.`
        : `${theme.title} in every session. Theme shuffle is on again: next switch in ${after.minutes} min.`,
  )
  await putCardAway($)
}

/**
 * The card. Its head holds the shuffle's own buttons, then the themes in three groups.
 * Preview shows a theme behind this chat for 20 seconds, counted down at the top with a Stop preview button.
 * Apply puts it up in every session and lets the shuffle carry on; Hold puts it up and keeps it.
 * The desktop draws a button's `label` and never its children, so both carry the same short word.
 */
function cardView(
  $: EngineInterface,
  { Box, Text, Button }: CardElements,
  settings: Settings,
  currentId: string | undefined,
  state: CardState,
) {
  const previewing = themeOf(state.preview)
  const groups: { key: string; head: string; themes: Theme[] }[] = [
    { key: 'mine', head: 'My themes', themes: [...CUSTOM_THEMES] },
    { key: 'dark', head: 'For dark windows', themes: COPIED.filter(t => t.window === 'dark') },
    { key: 'light', head: 'For light windows', themes: COPIED.filter(t => t.window === 'light') },
  ]
  const toggleWord = settings.on && !settings.hold ? 'Stop shuffle' : 'Start shuffle'
  return (
    <Box flexDirection="column" borderStyle="round" paddingX={1} gap="md">
      <Box flexDirection="row" flexWrap="wrap" gap={1}>
        <Text bold>Theme shuffle</Text>
        <Button
          key="now"
          label="Shuffle now"
          onPress={async () => {
            const settings = { ...(await loadSettings($)), on: true, hold: false }
            await saveSettings($, settings)
            shown = undefined
            await show($, await choose($, settings))
            await putCardAway($)
          }}
        >
          Shuffle now
        </Button>
        <Button
          key="toggle"
          label={toggleWord}
          onPress={async () => {
            const was = await loadSettings($)
            const running = was.on && !was.hold
            await saveSettings($, running ? { ...was, on: false } : { ...was, on: true, hold: false })
            if (running) shown = undefined
            else quietly($, () => sync($))
            void $.ui.toast(running ? 'Shuffle is off.' : `Shuffling every ${was.minutes} min.`)
            await putCardAway($)
          }}
        >
          {toggleWord}
        </Button>
        <Button
          key="close"
          label="Close"
          role="dismiss"
          autoFocus
          onPress={async () => {
            // Closing the card also ends a running preview, so it can't outlive the card unseen.
            try {
              if (previewEnding !== undefined) await endPreview($)
            } finally {
              await putCardAway($)
            }
          }}
        >
          Close
        </Button>
      </Box>
      <Text dimColor>{describe(settings, themeOf(currentId))}</Text>
      {previewing === undefined
        ? [<Text key="hint" dimColor>Press Preview on a theme to see it behind the chat for 20 seconds.</Text>]
        : [
            <Box key="previewing" flexDirection="row" flexWrap="wrap" alignItems="center" gap={1}>
              <Text bold>{`Previewing ${previewing.title}: back in ${state.left ?? PREVIEW_SECONDS}s`}</Text>
              <Button key="stop-preview" label="Stop preview" onPress={() => endPreview($)}>
                Stop preview
              </Button>
            </Box>,
          ]}
      {groups.map(group => (
        <Box key={`group-${group.key}`} flexDirection="column" gap="md">
          <Text key={`head-${group.key}`} size="heading" bold>
            {group.head}
          </Text>
          {group.themes.map(theme => {
            const isNow = settings.on && currentId === theme.id
            return (
              <Box key={`theme-${theme.id}`} flexDirection="column" gap="xs">
                <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" columnGap="md" rowGap="xs">
                  <Text bold={isNow}>
                    {isNow ? '✓ ' : ''}
                    {theme.title}
                  </Text>
                  <Box flexDirection="row" gap={1}>
                    <Button
                      key={`preview-${theme.id}`}
                      label={state.preview === theme.id ? 'Previewing' : 'Preview'}
                      onPress={() => preview($, theme)}
                    >
                      {state.preview === theme.id ? 'Previewing' : 'Preview'}
                    </Button>
                    <Button key={`apply-${theme.id}`} label="Apply" onPress={() => pickOnCard($, theme, false)}>
                      Apply
                    </Button>
                    <Button key={`hold-${theme.id}`} label="Hold" onPress={() => pickOnCard($, theme, true)}>
                      Hold
                    </Button>
                  </Box>
                </Box>
                <Text dimColor>{theme.blurb}</Text>
              </Box>
            )
          })}
        </Box>
      ))}
    </Box>
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      await $.command.register({
        name: COMMAND,
        description: 'Shuffle backdrops everywhere: list, now, hold, on, off, <minutes>, light, dark, all, cursor on|off, or a theme name.',
        argumentHint: 'list|now|hold|on|off|<minutes>|light|dark|all|cursor off|<name>',
      })
    } catch (error) {
      void $.ui.log(`theme-shuffle: /${COMMAND} not available (${String(error)})`)
    }
    // A reload stops the preview's timer but the card's state stays: drop a stale "Previewing" line.
    // Never clear or set the theme here: a clear at a reload wipes whatever theme stands.
    previewEnding?.cancel()
    previewEnding = undefined
    quietly($, async () => {
      await update($, card, (was: CardState): CardState =>
        was.preview === undefined && was.left === undefined ? was : { ...was, preview: undefined, left: undefined },
      )
    })
    ticker?.cancel()
    ticker = $.clock.every(TICK_MS, () => {
      quietly($, () => sync($))
      quietly($, () => refreshUsage($))
    })
    quietly($, () => sync($))
    quietly($, () => refreshUsage($))
    // The shipped van badge, if this copy has one; then redraw with it.
    quietly($, async () => {
      fileBadge = cleanBadge(await $.fs.read(`${$.plugin.root}/badge.txt`).catch(() => ''))
      await syncFx($, await loadSettings($))
    })
    // Once ever: how to get the backdrops moving, and drawn at all, if the system asks apps for less motion or no
    // transparency. A new key from 0.6.7, so people who saw the motion-only tip see this one once too.
    quietly($, async () => {
      if ((await $.store.get('backdrop-tip')) === true) return
      await $.store.set('backdrop-tip', true)
      void $.ui.toast(`theme-shuffle: ${MOTION_TIP}`)
    })
    // Once per Claude Code update: can sound files play yet? (Silent; tells you once when they can.)
    quietly($, () => checkClipsOncePerUpdate(engineIo($)))
    return next(e)
  })

  // The context window changes most at the end of a turn: redraw live themes then too.
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    quietly($, () => refreshUsage($))
    return result
  })

  // While the mod drives the backdrop, theme-examples' own sets and clears are held, so the two never fight.
  on('theme.set', async ($, e, next) => {
    if (next.origin.plugin === PICKER && (await isOnForSure($))) {
      return { value: { isDrawn: false, reason: `theme-shuffle is on. Run /${COMMAND} off to pick your own theme.` } }
    }
    const result = await next(e)
    // The hook's result wraps the set's own: drawn, or standing for a window yet to attach (a requestId).
    const set = 'value' in result ? result.value : undefined
    const stands = set !== undefined && (set.isDrawn || set.requestId !== undefined)
    // Another plugin's theme now stands in this session: forget what this mod showed, so while shuffle is on the
    // next tick puts the shared theme back instead of believing it is still up.
    if (stands && next.origin.plugin !== PLUGIN) shown = undefined
    // Remembered so a preview can go back to it; a preview's own set is not.
    if (stands && previewEnding === undefined) {
      await update($, last, (): LastTheme => ({ set: e })).catch(() => undefined)
    }
    return result
  })

  on('theme.clear', async ($, e, next) => {
    if (next.origin.plugin === PICKER && (await isOnForSure($))) {
      return { value: { isDrawn: false, reason: `theme-shuffle is on. Run /${COMMAND} off to clear it.` } }
    }
    const result = await next(e)
    shown = undefined
    if (previewEnding === undefined) await update($, last, (): LastTheme => ({})).catch(() => undefined)
    return result
  })

  // A person reaching for /custom-theme (the card or a name) wants to pick: shuffle steps aside everywhere.
  on('command.run', { command: 'custom-theme' }, async ($, e, next) => {
    const asked = e.args.trim().toLowerCase()
    if (e.origin.kind !== 'plugin' && asked !== 'list') {
      const settings = await loadSettings($)
      if (settings.on) {
        await saveSettings($, { ...settings, on: false })
        shown = undefined
        void $.ui.toast(`Theme shuffle is off so you can pick. /${COMMAND} on starts it again.`)
      }
    }
    return next(e)
  })

  // Pixel Meadow answers clicks on the bare backdrop: a star block pops a little Clawd out (and tells Clawd pet, which
  // gets a fright), and the flower, if it is out, ducks back into its stump. The app gives the click in 1/64ths of the
  // window and not the window's size, so the scene's points are read for a common wide window and the targets are
  // generous.
  on('ui.pointer', async ($, e, next) => {
    const result = await next(e)
    if (e.scene !== 'pixel-meadow') return result
    const theme = themeOf('pixel-meadow')
    if (theme === undefined) return result
    const vx = e.x * 1600
    const vy = 50 + e.y * 900
    const now = await $.clock.now()
    const pad = 70
    const half = MEADOW_BLOCK_SIZE / 2
    const near = MEADOW_BLOCKS.map((b, i) => ({ i, d: Math.hypot(vx - (b.x + half), vy - (b.y + half)) }))
      .filter(h => Math.abs(vx - (MEADOW_BLOCKS[h.i]!.x + half)) <= half + pad && Math.abs(vy - (MEADOW_BLOCKS[h.i]!.y + half)) <= half + pad)
      .sort((a, b) => a.d - b.d)[0]
    if (near !== undefined) {
      await update($, meadow, (was: MeadowFx): MeadowFx => ({ ...was, clawdAt: now, clawdBlock: near.i }))
      // The same theme set again with a marked id: Clawd pet watches theme sets and reacts to "-clawd".
      quietly($, () => show($, theme, `clawd-${near.i}`))
      return result
    }
    const onStump = vx >= MEADOW_STUMP.x - pad && vx <= MEADOW_STUMP.x + MEADOW_STUMP.w + pad && vy >= 430 && vy <= 830
    if (onStump) {
      // Only while the flower is out (its 11 s beat: rising at 5.5 s, out 6.6 to 9.2 s, sinking by 10.3 s).
      const beat = (now / 1000) % PEEK_S
      if (beat >= 6 && beat <= 9.8) {
        const until = now + (PEEK_S - beat) * 1000
        await update($, meadow, (was: MeadowFx): MeadowFx => ({ ...was, plantHideAt: now, plantHideUntil: until }))
        // Redraw when its beat starts over, so it goes back to peeking on its own.
        $.clock.after(until - now + 50, () =>
          quietly($, async () => {
            await update($, meadow, (was: MeadowFx): MeadowFx => ({ ...was }))
          }),
        )
      }
    }
    return result
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.plugin !== PLUGIN || e.surface !== 'desktop') return next(e)
    const theme = themeOf(typeof e.props.scene === 'string' ? e.props.scene : undefined)
    if (theme === undefined) return next(e)
    const { Svg, Shader } = $.ui.resolve(e)
    // A live theme is drawn fresh from this session's figures; reading the atom redraws it when they change.
    const drawn =
      theme.id === 'pixel-meadow'
        ? pixelMeadowSvg(await read($, meadow), await $.clock.now())
        : theme.id === 'neon-coast'
          ? neonCoastSvg(((await read($, fx)) as FxState).vanLogo)
          : theme.live === undefined
          ? sceneOf(theme)
          : theme.live(await read($, usage), await $.clock.now())
    // Mouse effects (unless /theme-shuffle cursor off): the theme's cursor shape over the bare backdrop, and a soft
    // glow that follows the mouse on scenes with no shader of their own. Reading the atom redraws on a change.
    const mouse = ((await read($, fx)) as FxState).mouse !== false
    const source = mouse ? withCursor(drawn, cursorFor(theme)) : drawn
    const still = <Svg isInteractive alt={`${theme.title}: ${theme.blurb}`} source={source} />
    if (theme.shader !== undefined) return overShader(Shader, theme.shader, still)
    // A shader shows the Svg under it as a still picture, so the glow would freeze a scene's own animation (it froze
    // Pixel Meadow and every animated theme in 0.4.x). Only a scene that doesn't animate gets the glow.
    const animates = /@keyframes|<animate/.test(source)
    return mouse && !animates ? withGlow(Shader, glowFor(theme), still) : still
  })

  // The card opens as a panel beside the chat (rows placed in the transcript drew nothing on the desktop app).
  on('ui.render', { component: 'Pane', requestId: CARD }, async ($, e) => {
    const state: CardState = await read($, card)
    return cardView($, $.ui.resolve(e), await loadSettings($), (await loadCurrent($))?.id, state)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const state: CardState = await read($, card)
    // A survey holds the band; the card yields to it.
    if (state.inBand !== true || e.props.hasSurvey) return next(e)
    return cardView($, $.ui.resolve(e), await loadSettings($), (await loadCurrent($))?.id, state)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    const settings = await loadSettings($)

    if (word === '') {
      // Asking for the status also puts the shared theme back up here, in case this session fell out of step.
      if (settings.on && previewEnding === undefined) {
        shown = undefined
        quietly($, () => sync($))
      }
      const current = themeOf((await loadCurrent($))?.id)
      return { text: `${describe(settings, current, await nextIn($, settings.minutes))} ${HELP}` }
    }

    if (word === 'list' || word === 'pick') {
      // The card opens as a panel beside the chat; where no panel can be drawn, it goes in the band above the prompt.
      await update($, card, (): CardState => ({ inBand: false, away: false }))
      const opened = await $.ui.open({ id: CARD, title: 'Theme shuffle' }).catch(error => ({
        isPlaced: false as const,
        reason: String(error),
      }))
      if (opened.isPlaced) return { text: 'Theme shuffle panel is open beside the chat.' }
      void $.ui.log(`theme-shuffle: panel not drawn (${opened.reason}); using the band above the prompt`, { to: 'debug' })
      await update($, card, (was: CardState): CardState => ({ ...was, inBand: true }))
      return { text: 'Theme shuffle card is open above the prompt.' }
    }

    const named = themeNamed(word)
    if (named !== undefined) {
      const after = await showEverywhere($, named, false)
      return { text: describe(after, named, after.minutes * 60_000) }
    }

    // The badge on Neon Coast's dark van: set on this computer only, so no name ships in the mod's code.
    const vanWords = /^van(?:-logo)?(?:\s+(.*))?$/.exec(word)
    if (vanWords !== null) {
      // "van off": plain white van. Bare "van": back to the default (the shipped badge, if any). "van X": badge X.
      const raw = (vanWords[1] ?? '').trim()
      const off = raw === 'off' || raw === 'none'
      const text = off || raw === '' ? '' : cleanBadge(raw)
      if (!off && raw !== '' && text === '') return { text: 'A van badge takes letters, digits and spaces (up to 10).' }
      const next = { ...settings, vanLogo: off ? '-' : text }
      await saveSettings($, next)
      await syncFx($, next)
      const badge = badgeFor(next)
      return {
        text:
          badge === ''
            ? "Neon Coast's van is plain white."
            : `Neon Coast's dark van carries a "${badge}" badge in every session on this computer.`,
      }
    }

    // Mouse effects only: the themed cursor shape and the glow. Leaves the shuffle itself alone.
    const mouseWords = /^(cursor|mouse)\s*(on|off)?$/.exec(word)
    if (mouseWords !== null) {
      const want = mouseWords[2] === undefined ? !settings.mouse : mouseWords[2] === 'on'
      const next = { ...settings, mouse: want }
      await saveSettings($, next)
      await syncFx($, next)
      return {
        text: want
          ? 'Mouse effects are on in every session: a themed cursor shape and a soft glow over the backdrop.'
          : `Mouse effects are off in every session; the shuffle carries on. /${COMMAND} cursor on brings them back.`,
      }
    }

    let changed: Settings
    if (word === 'off') changed = { ...settings, on: false }
    else if (word === 'hold') changed = { ...settings, on: true, hold: true }
    else if (word === 'on' || word === 'now') changed = { ...settings, on: true, hold: false }
    else if (word === 'light' || word === 'dark' || word === 'all') changed = { ...settings, pool: word, on: true, hold: false }
    else if (/^\d+(\.\d+)?$/.test(word) && Number(word) >= 1) changed = { ...settings, minutes: Number(word), on: true, hold: false }
    else if (/^\d+(\.\d+)?$/.test(word)) return { text: `Minutes must be 1 or more, e.g. /${COMMAND} 10.` }
    else {
      const hints = themeHints(word)
      if (hints.length === 1) {
        const only = hints[0] as Theme
        const after = await showEverywhere($, only, false)
        return { text: describe(after, only, after.minutes * 60_000) }
      }
      if (hints.length > 1) {
        const some = hints.slice(0, 3).map(theme => theme.title).join(', ')
        return { text: `No theme "${word}". Did you mean: ${some}? /${COMMAND} list shows them all.` }
      }
      return {
        text: `No option or theme "${word}". /${COMMAND} list shows the themes; options: now, hold, on, off, <minutes>, light, dark, all.`,
      }
    }

    await saveSettings($, changed)
    if (!changed.on) {
      shown = undefined
      return { text: describe(changed, undefined) }
    }

    // Hold keeps the theme on screen (the shared one), picking only when there is none it knows.
    // Else a new pick for "now", a different pool, or turning it back on; otherwise keep the timing.
    const kept = themeOf((await loadCurrent($))?.id)
    const fresh = word === 'now' || (word === 'hold' ? kept === undefined : !settings.on || changed.pool !== settings.pool)
    const theme = fresh ? await choose($, changed) : kept
    if (theme !== undefined) {
      shown = fresh || !settings.on ? undefined : shown
      await show($, theme)
    }
    return { text: describe(changed, theme, await nextIn($, changed.minutes)) }
  }).catch(($, e, next) => ({
    text: `theme-shuffle could not finish (${next.error.message ?? next.error.kind}). Run /${COMMAND} to see what is set now. ${HELP}`,
  }))
}
