// Themes of this mod's own, beside the ones copied from theme-examples.
// A live theme redraws from the session's usage: its `live` builds the SVG from the latest figures.
import type { Theme } from './themes'
import type { LiveUsage, MeadowFx } from '../types'

/** `live` gets the session's figures and the clock (ms), so time-based parts pick up where they were on a redraw. */
export type ShuffleTheme = Theme & { live?: (usage: LiveUsage, nowMs?: number) => string }

// How long the skier's run lasts; the same 9 s is in the .s-ski rule below.
const SKI_MS = 9000

const W = 1600
const H = 1000

/** A small fixed pseudo-random sequence, so the same scene comes out on every call. */
function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}

const r1 = (n: number): string => n.toFixed(1)

/** A pine in three tiers, with snow caps that thicken as `snow` (0 to 1) rises. */
function pine(x: number, base: number, h: number, fill: string, snow: number): string {
  const tiers = [
    { top: base - h, w: h * 0.32 },
    { top: base - h * 0.72, w: h * 0.42 },
    { top: base - h * 0.45, w: h * 0.52 },
  ]
  const trunk = `<rect x="${r1(x - h * 0.03)}" y="${r1(base - h * 0.2)}" width="${r1(h * 0.06)}" height="${r1(h * 0.2)}" fill="#2a1d18"/>`
  const body = tiers
    .map(t => {
      const bottom = t.top + h * 0.42
      // A cap on the tip of each tier: a small dusting at first, a deeper cap as snow rises.
      const ch = h * (0.05 + snow * 0.09)
      const hw = (t.w * ch) / (h * 0.42)
      return (
        `<path d="M${r1(x)} ${r1(t.top)}L${r1(x + t.w)} ${r1(bottom)}L${r1(x - t.w)} ${r1(bottom)}Z" fill="${fill}"/>` +
        `<path d="M${r1(x)} ${r1(t.top)}L${r1(x + hw)} ${r1(t.top + ch)}` +
        `Q${r1(x)} ${r1(t.top + ch * 0.6)} ${r1(x - hw)} ${r1(t.top + ch)}Z" fill="#e8eef9" opacity="0.92"/>`
      )
    })
    .join('')
  return trunk + body
}

/** A wavy snow surface from left to right at height `top`, filled to the bottom. */
function drift(top: number, amp: number, phase: number, fill: string): string {
  let d = `M0 ${H}L0 ${r1(top)}`
  for (let x = 0; x <= W; x += 80) {
    const y = top + Math.sin(x / 190 + phase) * amp + Math.sin(x / 67 + phase * 2) * amp * 0.35
    d += `L${x} ${r1(y)}`
  }
  return `<path d="${d}L${W} ${H}Z" fill="${fill}"/>`
}

/** One band of flakes, drawn twice (one screen apart) so the falling loop never shows a seam. */
function flakes(seed: number, count: number, size: number, opacity: number): string {
  const rnd = seeded(seed)
  let dots = ''
  for (let i = 0; i < count; i += 1) {
    const x = rnd() * W
    const y = rnd() * H
    const r = size * (0.6 + rnd() * 0.8)
    dots += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`
  }
  return `<g>${dots}</g><g transform="translate(0 -${H})">${dots}</g>`
}

/** A robin in a knit winter hat, perched at (x, y) on the sign's top edge, bobbing slowly. */
function robin(x: number, y: number): string {
  return (
    `<g transform="translate(${x} ${y}) scale(1.7)"><g class="s-bob">` +
    `<path d="M14 -24L40 -14L36 -8L12 -14Z" fill="#4d3322"/>` +
    `<path d="M-6 -2V8M-8 8H-2M5 -2V8M3 8H9" stroke="#3a2a1c" stroke-width="2.2" stroke-linecap="round"/>` +
    `<ellipse cx="0" cy="-24" rx="26" ry="22" fill="#6e4a30"/>` +
    `<ellipse cx="-8" cy="-21" rx="17" ry="16" fill="#e0632f"/>` +
    `<ellipse cx="-4" cy="-8" rx="14" ry="7" fill="#efe4d2"/>` +
    `<path d="M2 -36Q22 -34 24 -18Q14 -22 4 -24Z" fill="#553823"/>` +
    `<circle cx="-14" cy="-48" r="15" fill="#6e4a30"/>` +
    `<circle cx="-20" cy="-43" r="9" fill="#e0632f"/>` +
    `<circle cx="-21" cy="-51" r="2.8" fill="#151010"/><circle cx="-22" cy="-52" r="0.9" fill="#ffffff"/>` +
    `<path d="M-33 -48L-42 -45.5L-33 -43Z" fill="#3a2a1c"/>` +
    `<path d="M-29 -57Q-16 -84 6 -73L1 -59Z" fill="#c8302c"/>` +
    `<path d="M-31 -59Q-14 -66 3 -58L2 -53Q-14 -60 -30 -54Z" fill="#f4f1ea"/>` +
    `<circle cx="7" cy="-74" r="6" fill="#f4f1ea"/>` +
    `</g></g>`
  )
}

/** A snowman standing on the snow at (x, base). It gets a top hat once the snow is deep. */
function snowman(x: number, base: number, hat: boolean): string {
  return (
    `<g transform="translate(${x} ${r1(base)})">` +
    `<path d="M-24 -96L-62 -122M-58 -118L-66 -130M24 -96L60 -124M56 -120L66 -132" stroke="#4a3022" stroke-width="4" stroke-linecap="round"/>` +
    `<circle cx="0" cy="-34" r="36" fill="#f2f5fb"/>` +
    `<circle cx="0" cy="-96" r="28" fill="#f2f5fb"/>` +
    `<circle cx="0" cy="-146" r="21" fill="#f2f5fb"/>` +
    `<path d="M-30 -36Q0 -18 30 -36" fill="none" stroke="#d3dcee" stroke-width="3"/>` +
    `<circle cx="0" cy="-104" r="3" fill="#222833"/><circle cx="0" cy="-90" r="3" fill="#222833"/><circle cx="0" cy="-76" r="3" fill="#222833"/>` +
    `<path d="M-20 -124Q0 -114 20 -124L18 -116Q0 -107 -18 -116Z" fill="#b8322c"/>` +
    `<path d="M10 -120L16 -96L24 -98L18 -118Z" fill="#b8322c"/>` +
    `<circle cx="-7" cy="-151" r="2.8" fill="#222833"/><circle cx="7" cy="-151" r="2.8" fill="#222833"/>` +
    `<path d="M-1 -145L-24 -140L-1 -140Z" fill="#e8822e"/>` +
    (hat
      ? `<rect x="-24" y="-168" width="48" height="6" rx="2" fill="#1c1f29"/><rect x="-15" y="-196" width="30" height="30" fill="#1c1f29"/><rect x="-15" y="-176" width="30" height="5" fill="#8a2a2a"/>`
      : '') +
    `</g>`
  )
}

/**
 * A skier who swoops once across the snow, left to right, when the context just grew.
 * Its resting place is off the left edge, so with motion reduced nothing stands in the scene.
 * `ageMs`: how far into the run this redraw is, so a redraw mid-run carries on instead of starting over.
 */
function skier(ground: number, ageMs: number): string {
  return (
    `<g transform="translate(-140 ${r1(ground - 6)})"><g class="s-ski" style="animation-delay:-${r1(ageMs / 1000)}s">` +
    `<circle cx="-30" cy="-6" r="7" fill="#ffffff" opacity="0.55"/><circle cx="-44" cy="-12" r="5" fill="#ffffff" opacity="0.4"/><circle cx="-56" cy="-4" r="4" fill="#ffffff" opacity="0.3"/>` +
    `<path d="M-26 2L44 2Q52 2 54 -4" stroke="#1d2433" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    `<path d="M-8 -2L2 -26L16 -22L10 -2" fill="#2f4f8f"/>` +
    `<path d="M0 -28L8 -58L26 -52L18 -24Z" fill="#d23c33"/>` +
    `<path d="M10 -50L36 -36" stroke="#d23c33" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M36 -36L30 2" stroke="#9aa3b5" stroke-width="2.5"/>` +
    `<circle cx="22" cy="-66" r="10" fill="#f0c9a6"/>` +
    `<path d="M11 -68Q14 -82 26 -80Q34 -78 33 -66Z" fill="#f2b632"/>` +
    `</g></g>`
  )
}

/** Snowdrift: night snowfall whose ground snow rises with the context window. */
export function snowdriftSvg(usage: LiveUsage, nowMs?: number): string {
  const known = usage.context !== undefined
  const pct = clamp(Math.round(usage.context ?? 0), 0, 100)
  const fill = pct / 100
  // The snow line climbs from 900 (inside a 16:9 crop) to 700 at 100%, burying the cabin walls and eaves so only the roof peak and chimney show.
  const ground = 900 - fill * 200
  const warn = known && pct >= 80
  // The skier runs for SKI_MS after the context last grew, and never on an unrelated redraw later.
  const skiAge = usage.skiAt === undefined || nowMs === undefined ? Infinity : nowMs - usage.skiAt
  // With the clock known, the endless loops resume at the same phase on every redraw instead of jumping back to the start.
  const t = nowMs === undefined ? undefined : nowMs / 1000
  const phase =
    t === undefined
      ? ''
      : `.s-fall-a{animation-delay:-${r1(t % 60)}s}.s-fall-b{animation-delay:-${r1(t % 42)}s}` +
        `.s-fall-c{animation-delay:-${r1(t % 30)}s}.s-sway{animation-delay:-${r1(t % 28)}s}` +
        `.s-bob{animation-delay:-${r1(t % 5)}s}.s-glow{animation-delay:-${r1(t % 7)}s}`
  const signText = warn ? '#ffc2a8' : '#fff1d6'
  const five = usage.fiveHour === undefined ? '' : `${Math.round(usage.fiveHour)}%`

  const rnd = seeded(7)
  let stars = ''
  for (let i = 0; i < 70; i += 1) {
    const x = rnd() * W
    const y = rnd() * 420
    stars += `<circle class="s-tw" style="animation-delay:-${r1(rnd() * 9)}s" cx="${r1(x)}" cy="${r1(y)}" r="${r1(0.8 + rnd() * 1.4)}"/>`
  }

  const leftPines = [
    pine(70, H - 20, 330, '#16303a', fill),
    pine(250, H - 10, 420, '#1b3a43', fill),
    pine(470, H - 30, 260, '#16303a', fill),
  ].join('')
  const rightPines = [
    pine(1190, H - 25, 300, '#16303a', fill),
    pine(1540, H - 15, 390, '#1b3a43', fill),
  ].join('')

  const roofSnow = 6 + fill * 26
  // Lifted so its door line sits above the bottom edge a wide window crops away.
  const cabin =
    `<g transform="translate(0 -60)">` +
    `<rect x="1270" y="790" width="210" height="170" fill="#3b2a22"/>` +
    `<path d="M1270 806H1480M1270 830H1480M1270 854H1480M1270 878H1480M1270 902H1480M1270 926H1480" stroke="#2c1f19" stroke-width="3"/>` +
    `<rect class="s-glow" x="1325" y="840" width="48" height="44" rx="3" fill="#ffc86b"/>` +
    `<path d="M1349 840V884M1325 862H1373" stroke="#3b2a22" stroke-width="4"/>` +
    `<path d="M1250 800L1375 705L1500 800Z" fill="#4a2f25"/>` +
    `<path d="M1244 ${r1(802)}L1375 ${r1(703 - roofSnow * 0.4)}L1506 802Q1375 ${r1(800 - roofSnow)} 1244 802Z" fill="#eef3fb"/>` +
    `<rect x="1430" y="700" width="22" height="60" fill="#3b2a22"/>` +
    `<rect x="1426" y="${r1(694 - roofSnow * 0.25)}" width="30" height="${r1(6 + roofSnow * 0.25)}" rx="3" fill="#eef3fb"/>` +
    `</g>`

  const boardSnow = 4 + fill * 16
  // Moved right of the left edge, so a narrow (half-snapped) window's crop keeps it in view.
  const sign =
    `<g transform="translate(150 0)">` +
    `<rect x="150" y="300" width="14" height="${H - 300}" fill="#4a3022"/>` +
    `<rect x="56" y="200" width="204" height="${five ? 150 : 118}" rx="10" fill="#6b4428" stroke="#3e2617" stroke-width="5"/>` +
    `<path d="M52 204Q158 ${r1(196 - boardSnow)} 264 204L264 ${r1(206 + boardSnow * 0.4)}Q158 ${r1(212)} 52 ${r1(206 + boardSnow * 0.4)}Z" fill="#eef3fb"/>` +
    `<text x="158" y="272" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="54" fill="${known ? signText : '#e9d6b4'}">${known ? `${pct}%` : '—'}</text>` +
    `<text x="158" y="302" text-anchor="middle" font-family="sans-serif" font-size="20" letter-spacing="2" fill="#e9d6b4">CONTEXT</text>` +
    (five
      ? `<text x="158" y="336" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#e9d6b4">5h limit ${five}</text>`
      : '') +
    `</g>`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<defs>` +
    `<linearGradient id="sd-sky" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#070d24"/><stop offset="0.6" stop-color="#16244a"/><stop offset="1" stop-color="#2a3a66"/>` +
    `</linearGradient>` +
    `<radialGradient id="sd-moon-glow"><stop offset="0" stop-color="#f4eed8" stop-opacity="0.35"/><stop offset="1" stop-color="#f4eed8" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="sd-window-glow"><stop offset="0" stop-color="#ffc86b" stop-opacity="0.45"/><stop offset="1" stop-color="#ffc86b" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<style>` +
    `.s-tw{fill:#dfe7ff;animation:sd-twinkle 9s ease-in-out infinite}` +
    `@keyframes sd-twinkle{0%,100%{opacity:.9}50%{opacity:.35}}` +
    `.s-glow{animation:sd-flicker 7s ease-in-out infinite}` +
    `@keyframes sd-flicker{0%,100%{opacity:1}50%{opacity:.82}}` +
    `.s-fall{fill:#ffffff}` +
    `.s-fall-a{animation:sd-fall 60s linear infinite;opacity:.55}` +
    `.s-fall-b{animation:sd-fall 42s linear infinite;opacity:.75}` +
    `.s-fall-c{animation:sd-fall 30s linear infinite;opacity:.9}` +
    `@keyframes sd-fall{from{transform:translateY(0)}to{transform:translateY(${H}px)}}` +
    `.s-sway{animation:sd-sway 14s ease-in-out infinite alternate}` +
    `@keyframes sd-sway{from{transform:translateX(-14px)}to{transform:translateX(14px)}}` +
    `.s-bob{animation:sd-bob 5s ease-in-out infinite}` +
    `@keyframes sd-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}` +
    `.s-ski{animation:sd-ski 9s ease-in-out 1 forwards}` +
    `@keyframes sd-ski{from{transform:translateX(0)}to{transform:translateX(${W + 300}px)}}` +
    phase +
    `</style>` +
    `<rect width="${W}" height="${H}" fill="url(#sd-sky)"/>` +
    stars +
    `<circle cx="1420" cy="150" r="150" fill="url(#sd-moon-glow)"/>` +
    `<circle cx="1420" cy="150" r="48" fill="#f1ecd8"/>` +
    `<circle cx="1404" cy="138" r="9" fill="#dcd5bc"/><circle cx="1436" cy="166" r="6" fill="#dcd5bc"/>` +
    `<path d="M0 760L170 600L300 690L470 540L640 700L800 610L980 720L1150 580L1330 690L1470 620L1600 700V${H}H0Z" fill="#22305a"/>` +
    `<path d="M470 540L430 577L455 572L470 588L488 570L512 576ZM1150 580L1112 616L1136 610L1150 626L1168 609L1190 616ZM170 600L140 628L162 624L176 636L190 624Z" fill="#c9d3ea"/>` +
    `<g class="s-sway"><g class="s-fall s-fall-a">${flakes(11, 70, 1.6, 1)}</g></g>` +
    leftPines +
    rightPines +
    `<circle cx="1349" cy="802" r="110" fill="url(#sd-window-glow)"/>` +
    cabin +
    sign +
    drift(ground - 18, 10, 1.3, '#b9c7e3') +
    drift(ground, 14, 0.2, '#eaf0fa') +
    // The snowman is built once the snow is deep enough (35%), and dressed up with a hat at 65%.
    (pct >= 35 ? snowman(500, ground + 8, pct >= 65) : '') +
    robin(346, 188) +
    (skiAge >= 0 && skiAge < SKI_MS ? skier(ground, skiAge) : '') +
    `<g class="s-sway"><g class="s-fall s-fall-b">${flakes(23, 55, 2.4, 1)}</g></g>` +
    `<g class="s-fall s-fall-c">${flakes(37, 30, 3.4, 1)}</g>` +
    `</svg>`
  )
}

/** One pixel block of the meadow's art, in 8-point pixels. */
const px = (x: number, y: number, w: number, h: number, fill: string): string =>
  `<rect x="${x * 8}" y="${y * 8}" width="${w * 8}" height="${h * 8}" fill="${fill}"/>`

/** A puffy pixel cloud at pixel (x, y). */
function pixelCloud(x: number, y: number): string {
  return (
    px(x + 2, y, 6, 1, '#ffffff') +
    px(x + 1, y + 1, 9, 1, '#ffffff') +
    px(x, y + 2, 12, 2, '#ffffff') +
    px(x + 1, y + 4, 10, 1, '#e3efff')
  )
}

/** Pip, the meadow's own hero: a round seed sprout with a leaf, two eyes and little boots. Drawn at the origin. */
function pip(): string {
  return (
    px(3, 0, 2, 1, '#3c9a3c') +
    px(4, -1, 3, 1, '#55c25a') +
    px(1, 1, 6, 1, '#f2b84b') +
    px(0, 2, 8, 4, '#f2b84b') +
    px(1, 6, 6, 1, '#d9962e') +
    px(2, 3, 1, 1, '#2a2233') +
    px(5, 3, 1, 1, '#2a2233') +
    px(3, 5, 2, 1, '#c4532f') +
    px(1, 7, 2, 1, '#6b3a24') +
    px(5, 7, 2, 1, '#6b3a24')
  )
}

/**
 * A star block: a golden block with a white star that bobs gently. Every few seconds it gives a little bump and a
 * sparkle floats up out of it. `delay` offsets its timing from the other blocks.
 */
/** A little pixel Clawd (32 wide, 17 tall at the origin): orange body, two eyes, side claws, four legs. */
function littleClawd(): string {
  const o = '#d97757'
  const k = '#1a1a1a'
  return (
    `<rect x="4" y="0" width="24" height="12" fill="${o}"/>` +
    `<rect x="0" y="4" width="4" height="4" fill="${o}"/><rect x="28" y="4" width="4" height="4" fill="${o}"/>` +
    `<rect x="9" y="3" width="3" height="4" fill="${k}"/><rect x="20" y="3" width="3" height="4" fill="${k}"/>` +
    `<rect x="6" y="12" width="3" height="5" fill="${o}"/><rect x="11" y="12" width="3" height="5" fill="${o}"/>` +
    `<rect x="18" y="12" width="3" height="5" fill="${o}"/><rect x="23" y="12" width="3" height="5" fill="${o}"/>`
  )
}

/** An animation delay that, given the clock, resumes a loop of `period` seconds at the same phase on every redraw. */
function lag(offset: number, period: number, t: number | undefined): string {
  return `-${r1(offset + (t === undefined ? 0 : t % period))}s`
}

/** A clicked block's Clawd: pops out (first 10%), jumps down to the grass and walks off the far side of the scene. */
const CLAWD_MS = 10000

/**
 * The Clawd who walks off. He takes over from the one popping out of the block at 10% (same spot, same size), jumps
 * down to the grass and walks off the side farther from his block, so he crosses the scene. `ageMs` resumes him at
 * the same point when a click redraws the backdrop.
 */
function clawdTrek(block: { x: number; y: number }, groundPt: number, ageMs: number): string {
  if (!(ageMs >= 0 && ageMs < CLAWD_MS)) return ''
  const dir = block.x + 32 < W / 2 ? 1 : -1
  const x0 = block.x
  const y0 = block.y - 68
  const floor = groundPt - 34
  const end = dir > 0 ? W + 40 : -110
  const at = (x: number, y: number) => `transform:translate(${r1(x)}px,${r1(y)}px)`
  const keys =
    `@keyframes m-trek{` +
    `0%,9.9%{${at(x0, y0)};opacity:0}` +
    `10%{${at(x0, y0)};opacity:1}` +
    `13%{${at(x0 + dir * 30, y0 - 50)}}` +
    `20%,23%{${at(x0 + dir * 90, floor)}}` +
    `100%{${at(end, floor)};opacity:1}}`
  // Facing where he walks: drawn at scale 2, mirrored when he heads left.
  const face = dir > 0 ? 'scale(2)' : 'translate(64 0) scale(-2 2)'
  return (
    `<style>${keys}.m-trek{animation:m-trek ${CLAWD_MS / 1000}s linear 1 forwards}` +
    `.m-step{animation:m-step 0.3s steps(2) infinite}@keyframes m-step{0%{transform:translateY(0)}50%{transform:translateY(-4px)}}</style>` +
    `<g class="m-trek" style="opacity:0;animation-delay:-${r1(ageMs / 1000)}s"><g class="m-step"><g transform="${face}">${littleClawd()}</g></g></g>`
  )
}

function starBlock(
  leftPt: number,
  topPt: number,
  delay: number,
  scale = 2,
  t?: number,
  clawdAgeMs = Infinity,
): string {
  // Drawn as a 32-point block at the origin, then moved to (leftPt, topPt) and scaled up.
  const x = 0
  const y = 0
  const top = 0
  const cx = 16
  const cy = 16
  const star = (r: number) => {
    const pts: string[] = []
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI / 5) * i - Math.PI / 2
      const rr = i % 2 === 0 ? r : r * 0.45
      pts.push(`${r1(Math.cos(a) * rr)} ${r1(Math.sin(a) * rr)}`)
    }
    return `M${pts.join('L')}Z`
  }
  return (
    `<g transform="translate(${leftPt} ${topPt}) scale(${scale})">` +
    `<g class="m-bob" style="animation-delay:${lag(delay, 3, t)}">` +
    // A clicked block pops a little Clawd up out of it (drawn first, so the block hides him at rest).
    (clawdAgeMs >= 0 && clawdAgeMs < CLAWD_MS
      ? `<g class="m-pop" style="animation-delay:-${r1(clawdAgeMs / 1000)}s"><g class="m-wiggle">${littleClawd()}</g></g>`
      : '') +
    `<g class="m-bump" style="animation-delay:${lag(delay, 7, t)}">` +
    px(x, y, 4, 4, '#ffc928') +
    px(x, y, 4, 1, '#fff09a') +
    px(x + 3, y + 1, 1, 3, '#d98c12') +
    px(x, y + 3, 4, 1, '#d98c12') +
    `<rect width="32" height="32" fill="none" stroke="#6b3a00" stroke-width="3"/>` +
    `<path transform="translate(${cx} ${cy})" d="${star(10)}" fill="#ffffff"/>` +
    `</g>` +
    `<g transform="translate(${cx} ${top})"><g class="m-sparkle" style="animation-delay:${lag(delay, 7, t)}">` +
    `<path d="${star(7)}" fill="#fff6c2"/>` +
    `</g></g></g></g>`
  )
}

/**
 * A hollow tree stump standing on the grass at (x, ground). Every so often a friendly snapping flower peeks out of it,
 * opens and closes its petals a few times, and ducks back in. The stump's front hides the flower while it is inside.
 */
function stumpWithFlower(leftPt: number, groundPt: number, scale = 2, duckAgeMs = Infinity): string {
  // Drawn with its foot at the origin (the grass line is y 0), then moved into place and scaled up.
  const x = 0
  const ground = 0
  const w = 80
  const h = 96
  const top = ground - h
  const mid = x + w / 2
  const flower =
    // Clicked while out, the flower ducks back in and stays down; otherwise it peeks on its own beat.
    `<g transform="translate(${mid} ${top})">` +
    (duckAgeMs >= 0 && duckAgeMs < Infinity
      ? `<g class="m-duck" style="animation-delay:-${r1(duckAgeMs / 1000)}s">`
      : `<g class="m-peek">`) +
    `<rect x="-4" y="-40" width="8" height="64" fill="#3c9a3c"/>` +
    `<rect x="4" y="-14" width="16" height="8" fill="#55c25a"/><rect x="-20" y="-2" width="16" height="8" fill="#55c25a"/>` +
    `<g transform="translate(0 -52)"><g class="m-snap">` +
    `<rect x="-22" y="-18" width="44" height="16" rx="6" fill="#ff8fb8"/>` +
    `<rect x="-22" y="2" width="44" height="16" rx="6" fill="#ff8fb8"/>` +
    `</g>` +
    `<rect x="-10" y="-8" width="20" height="16" rx="4" fill="#ffd23f"/>` +
    `<rect x="-5" y="-4" width="3" height="4" fill="#2a2233"/><rect x="2" y="-4" width="3" height="4" fill="#2a2233"/>` +
    `</g></g></g>`
  return (
    `<g transform="translate(${leftPt} ${groundPt}) scale(${scale})">` +
    // The dark hollow, then the flower inside it, then the stump's front, which covers the flower when it is down.
    `<rect x="${x + 8}" y="${top - 8}" width="${w - 16}" height="16" fill="#3b2418"/>` +
    // Clipped at the grass line, so the tucked-away stem never shows through the soil.
    `<clipPath id="m-above"><rect x="-400" y="-1000" width="800" height="1000"/></clipPath>` +
    `<g clip-path="url(#m-above)">${flower}</g>` +
    `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="#a0612f" stroke="#3b2418" stroke-width="4"/>` +
    `<rect x="${x}" y="${top}" width="${w}" height="12" fill="#e6b77c"/>` +
    `<rect x="${x + 12}" y="${top + 2}" width="${w - 24}" height="6" fill="#3b2418"/>` +
    `<rect x="${x + 14}" y="${top + 24}" width="6" height="56" fill="#6b4029"/>` +
    `<rect x="${x + 44}" y="${top + 32}" width="6" height="48" fill="#6b4029"/>` +
    `<rect x="${x + w - 10}" y="${top + 18}" width="6" height="64" fill="#a8774f"/>` +
    `</g>`
  )
}

/** A floating gem that turns slowly in place. */
function gem(cx: number, cy: number, delay: number, t?: number): string {
  return (
    `<g transform="translate(${cx} ${cy})"><g class="m-spin" style="animation-delay:${lag(delay, 3.2, t)}">` +
    `<path d="M0 -14L10 0L0 14L-10 0Z" fill="#ff6fa8"/><path d="M0 -14L10 0L0 0Z" fill="#ffb3d1"/>` +
    `</g></g>`
  )
}

/**
 * Pixel Meadow: an original retro side-scroller scene. Puffy clouds drift over green hills, a windmill turns, brick
 * ledges float with gem blocks, pink gems turn in the air, and Pip the seed sprout hops along the grass.
 */
/** Where Pixel Meadow's star blocks sit (top-left, in points) and how big they are, for drawing and for clicks. */
export const MEADOW_BLOCKS: readonly { x: number; y: number; delay: number }[] = [
  { x: 120, y: 400, delay: 0 },
  { x: 256, y: 400, delay: 2.3 },
  { x: 392, y: 400, delay: 4.1 },
  { x: 1110, y: 310, delay: 5.2 },
]
export const MEADOW_BLOCK_SIZE = 64
/** The stump's left edge and width in points, and the 11 s beat its flower peeks on. */
export const MEADOW_STUMP = { x: 1140, w: 160 } as const
export const PEEK_S = 11

/**
 * Pixel Meadow. `fx`: what a click set off (a Clawd out of a block, the flower ducking). `nowMs`: the clock, so every
 * loop resumes at the same phase when a click redraws the scene, instead of starting over.
 */
export function pixelMeadowSvg(fx: MeadowFx = {}, nowMs?: number): string {
  // In 8-point pixels: 800 points, high enough that a wide window's crop still shows the grass and Pip.
  const ground = 100
  const t = nowMs === undefined ? undefined : nowMs / 1000
  const age = (at: number | undefined) => (at === undefined || nowMs === undefined ? Infinity : nowMs - at)
  const clawdAge = age(fx.clawdAt)
  const ducking = nowMs !== undefined && fx.plantHideUntil !== undefined && nowMs < fx.plantHideUntil
  const phase =
    t === undefined
      ? ''
      : `.m-drift-a{animation-delay:${lag(0, 180, t)}}.m-drift-b{animation-delay:${lag(0, 280, t)}}` +
        `.m-peek{animation-delay:${lag(0, PEEK_S, t)}}.m-snap{animation-delay:${lag(0, 0.9, t)}}` +
        `.m-turn{animation-delay:${lag(0, 24, t)}}.m-walk{animation-delay:${lag(0, 52, t)}}` +
        `.m-hop{animation-delay:${lag(0, 1.3, t)}}`
  const clouds =
    `<g class="m-drift-a">${pixelCloud(10, 10)}${pixelCloud(120, 6)}</g>` +
    `<g class="m-drift-b">${pixelCloud(60, 16)}${pixelCloud(165, 12)}</g>`
  const flowers = [14, 37, 58, 83, 131, 152, 176, 191]
    .map((x, i) => px(x, ground - 1, 1, 1, i % 2 === 0 ? '#ff7a59' : '#ffd23f') + px(x, ground, 1, 1, '#2e8b3a'))
    .join('')
  // Big brick ledges with star blocks above them, toward the sides where the chat doesn't cover them.
  const ledges =
    `<rect x="96" y="560" width="384" height="64" fill="url(#m-brick)" stroke="#5a2a10" stroke-width="6"/>` +
    `<rect x="1000" y="470" width="320" height="64" fill="url(#m-brick)" stroke="#5a2a10" stroke-width="6"/>` +
    MEADOW_BLOCKS.map((b, i) => starBlock(b.x, b.y, b.delay, 2, t, fx.clawdBlock === i ? clawdAge : Infinity)).join('')
  const gems = gem(300, 330, 0, t) + gem(1240, 260, 0.8, t) + gem(760, 420, 1.6, t) + gem(560, 620, 2.4, t)
  const windmill =
    `<g transform="translate(1430 ${ground * 8 - 10})">` +
    `<path d="M-22 0L-14 -150L14 -150L22 0Z" fill="#e9dcc3"/><rect x="-8" y="-40" width="16" height="40" fill="#8a5a3c"/>` +
    `<g transform="translate(0 -150)"><g class="m-turn">` +
    `<rect x="-6" y="-100" width="12" height="100" fill="#f6efe0"/><rect x="-6" y="0" width="12" height="100" fill="#f6efe0"/>` +
    `<rect x="-100" y="-6" width="100" height="12" fill="#f6efe0"/><rect x="0" y="-6" width="100" height="12" fill="#f6efe0"/>` +
    `</g><circle r="10" fill="#8a5a3c"/></g></g>`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">` +
    `<defs>` +
    `<linearGradient id="m-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d9bff"/><stop offset="1" stop-color="#a6e0ff"/></linearGradient>` +
    `<pattern id="m-brick" width="64" height="32" patternUnits="userSpaceOnUse">` +
    `<rect width="64" height="32" fill="#e0743a"/><rect y="14" width="64" height="4" fill="#7a3414"/><rect x="30" width="4" height="14" fill="#7a3414"/><rect x="0" y="18" width="4" height="14" fill="#7a3414"/>` +
    `</pattern>` +
    `<pattern id="m-dirt" width="32" height="32" patternUnits="userSpaceOnUse">` +
    `<rect width="32" height="32" fill="#b8743d"/><rect x="4" y="6" width="6" height="4" fill="#8a4f22"/><rect x="20" y="20" width="6" height="4" fill="#8a4f22"/><rect x="18" y="4" width="4" height="4" fill="#b37a4a"/>` +
    `</pattern>` +
    `</defs>` +
    `<style>` +
    `.m-drift-a{animation:m-drift 90s linear infinite alternate}` +
    `.m-drift-b{animation:m-drift 140s linear infinite alternate-reverse}` +
    `@keyframes m-drift{from{transform:translateX(-60px)}to{transform:translateX(60px)}}` +
    `.m-bob{animation:m-bob 3s ease-in-out infinite}` +
    // A star block's bump and its sparkle share one 7 s beat; the flower peeks once every 11 s and snaps while up.
    `.m-bump{animation:m-bump 7s ease-out infinite}` +
    `@keyframes m-bump{0%,88%,100%{transform:translateY(0)}92%{transform:translateY(-12px)}96%{transform:translateY(0)}}` +
    `.m-sparkle{opacity:0;animation:m-sparkle 7s ease-out infinite}` +
    `@keyframes m-sparkle{0%,89%{opacity:0;transform:translateY(0)}92%{opacity:1;transform:translateY(-16px)}100%{opacity:0;transform:translateY(-70px)}}` +
    `.m-peek{animation:m-peek 11s ease-in-out infinite}` +
    `@keyframes m-peek{0%,50%{transform:translateY(110px)}60%,84%{transform:translateY(0)}94%,100%{transform:translateY(110px)}}` +
    `.m-snap{animation:m-snap 0.9s ease-in-out infinite}` +
    `@keyframes m-snap{0%,100%{transform:scaleY(1)}50%{transform:scaleY(0.35)}}` +
    `@keyframes m-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}` +
    `.m-spin{animation:m-spin 3.2s ease-in-out infinite}` +
    `@keyframes m-spin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(0.2)}}` +
    `.m-turn{animation:m-turn 24s linear infinite}` +
    `@keyframes m-turn{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}` +
    `.m-walk{animation:m-walk 26s linear infinite alternate}` +
    `@keyframes m-walk{from{transform:translateX(180px)}to{transform:translateX(1300px)}}` +
    `.m-hop{animation:m-hop 1.3s ease-in-out infinite}` +
    `@keyframes m-hop{0%,100%{transform:translateY(0)}45%{transform:translateY(-38px)}}` +
    // A clicked block: Clawd rises out (the first second), then the walker in clawdTrek takes over from the same spot.
    `.m-pop{animation:m-pop ${CLAWD_MS / 1000}s ease-out 1 forwards}` +
    `@keyframes m-pop{0%{transform:translateY(30px);opacity:1}8%,9.9%{transform:translateY(-34px);opacity:1}10%,100%{transform:translateY(-34px);opacity:0}}` +
    `.m-wiggle{animation:m-wiggle 0.4s ease-in-out infinite}` +
    `@keyframes m-wiggle{0%,100%{transform:translateX(-2px)}50%{transform:translateX(2px)}}` +
    // A clicked flower ducks into the stump fast and stays down until its beat starts over.
    `.m-duck{animation:m-duck 11s ease-in 1 forwards}` +
    `@keyframes m-duck{0%{transform:translateY(0)}3%,100%{transform:translateY(110px)}}` +
    phase +
    `</style>` +
    `<rect width="${W}" height="${H}" fill="url(#m-sky)"/>` +
    clouds +
    `<path d="M0 700Q200 500 420 680T860 660T1300 640T1600 660V${H}H0Z" fill="#5fd35a" stroke="#1f6b2a" stroke-width="6"/>` +
    `<path d="M0 760Q260 640 520 740T1040 730T1600 720V${H}H0Z" fill="#38b544" stroke="#1f6b2a" stroke-width="6"/>` +
    windmill +
    ledges +
    gems +
    `<rect y="${ground * 8}" width="${W}" height="16" fill="#2ecc40"/>` +
    `<rect y="${ground * 8 + 16}" width="${W}" height="${H - ground * 8 - 16}" fill="url(#m-dirt)"/>` +
    `<rect y="${ground * 8 + 16}" width="${W}" height="6" fill="#1f6b2a"/>` +
    flowers +
    // The clicked block's Clawd, on his way across (in front of the grass and flowers).
    (fx.clawdBlock !== undefined && MEADOW_BLOCKS[fx.clawdBlock] ? clawdTrek(MEADOW_BLOCKS[fx.clawdBlock]!, ground * 8, clawdAge) : '') +
    stumpWithFlower(MEADOW_STUMP.x, ground * 8, 2, ducking ? age(fx.plantHideAt) : Infinity) +
    `<g transform="translate(0 ${ground * 8 - 64})"><g class="m-walk"><g class="m-hop">${pip()}</g></g></g>` +
    `</svg>`
  )
}

/**
 * An original low sports car, side on, facing right: the cabin sits toward the back and a long low hood runs to the
 * nose at the right, where the headlight and its beam are; the red taillight is on the squared-off tail at the left.
 */
function neonCar(body: string, trim: string): string {
  return (
    `<path d="M200 -16L270 -22L262 0L200 -6Z" fill="#fff2b3" opacity="0.35"/>` +
    `<path d="M0 -4L2 -26L28 -30L50 -46L98 -46L126 -28L188 -22L200 -14L198 4L4 4Z" fill="${body}"/>` +
    `<path d="M56 -42L96 -42L118 -28L42 -28Z" fill="#1b2140"/>` +
    `<path d="M2 -12L198 -12" stroke="${trim}" stroke-width="2" opacity="0.9"/>` +
    `<rect x="191" y="-18" width="8" height="5" fill="#fff6c9"/><rect x="0" y="-24" width="6" height="7" fill="#ff3355"/>` +
    `<circle cx="44" cy="4" r="15" fill="#0b0d18"/><circle cx="44" cy="4" r="6" fill="#8a93b8"/>` +
    `<circle cx="160" cy="4" r="15" fill="#0b0d18"/><circle cx="160" cy="4" r="6" fill="#8a93b8"/>`
  )
}

// Other traffic, all side on and facing right, wheels on the same ground line as the sports car (wheel centres at y 4
// for cars, the lower edge at about y 19), each with a headlight beam ahead and a taillight behind.
const wheelAt = (cx: number, r = 15) =>
  `<circle cx="${cx}" cy="${19 - r}" r="${r}" fill="#0b0d18"/><circle cx="${cx}" cy="${19 - r}" r="${r * 0.4}" fill="#8a93b8"/>`
const beam = (x: number, y: number) => `<path d="M${x} ${y - 4}L${x + 66} ${y - 10}L${x + 60} ${y + 10}L${x} ${y + 6}Z" fill="#fff2b3" opacity="0.33"/>`

/**
 * Text for the badge on Neon Coast's dark van: capital letters, digits and spaces only, at most 10, so it is always
 * safe inside the drawing. Empty means the plain white van.
 */
export function cleanBadge(text: string | undefined): string {
  return (text ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 10)
}

/** A dark van with a red lower stripe and a rounded white-outlined badge on its side, holding `badge`. */
function badgeVan(badge: string): string {
  const fit = Math.min(96, badge.length * 13)
  return (
    beam(206, -14) +
    `<path d="M0 4L0 -62L136 -64L172 -38L204 -30L206 4Z" fill="#16161d"/>` +
    `<path d="M140 -58L168 -36L140 -36Z" fill="#2c3150"/>` +
    `<rect x="0" y="-8" width="206" height="6" fill="#c0262c"/>` +
    `<g transform="translate(72 -34)">` +
    `<path d="M-56 -12Q-56 -19 -48 -19Q0 -24 48 -19Q56 -19 56 -12L56 12Q56 19 48 19Q0 24 -48 19Q-56 19 -56 12Z" fill="none" stroke="#ffffff" stroke-width="3.5"/>` +
    `<text x="0" y="7" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="19" fill="#ffffff" textLength="${fit}" lengthAdjust="spacingAndGlyphs">${badge}</text>` +
    `</g>` +
    `<rect x="198" y="-22" width="8" height="6" fill="#fff6c9"/><rect x="0" y="-50" width="5" height="12" fill="#ff3355"/>` +
    wheelAt(40) +
    wheelAt(166)
  )
}

/** A boxy delivery van: tall body, short sloped nose, side window strip. */
function neonVan(body: string, stripe: string): string {
  return (
    beam(206, -14) +
    `<path d="M0 4L0 -62L136 -64L172 -38L204 -30L206 4Z" fill="${body}"/>` +
    `<path d="M140 -58L168 -36L140 -36Z" fill="#1b2140"/>` +
    `<rect x="10" y="-30" width="124" height="6" fill="${stripe}"/>` +
    `<rect x="198" y="-22" width="8" height="6" fill="#fff6c9"/><rect x="0" y="-50" width="5" height="12" fill="#ff3355"/>` +
    wheelAt(40) +
    wheelAt(166)
  )
}

/** A pickup truck: cab in the middle, open bed at the back, a tall square nose. */
function neonPickup(body: string, trim: string): string {
  return (
    beam(208, -16) +
    `<path d="M0 4L0 -30L92 -30L98 -56L146 -56L164 -32L206 -28L208 4Z" fill="${body}"/>` +
    `<path d="M104 -52L142 -52L156 -32L100 -32Z" fill="#1b2140"/>` +
    `<path d="M6 -26L88 -26" stroke="${trim}" stroke-width="3"/>` +
    `<rect x="200" y="-24" width="8" height="6" fill="#fff6c9"/><rect x="0" y="-28" width="5" height="9" fill="#ff3355"/>` +
    wheelAt(42, 16) +
    wheelAt(168, 16)
  )
}

/** A small rounded hatchback. */
function neonHatch(body: string): string {
  return (
    beam(150, -12) +
    `<path d="M0 4L0 -30L20 -50L84 -52L112 -30L148 -24L152 4Z" fill="${body}"/>` +
    `<path d="M26 -46L80 -47L100 -30L22 -30Z" fill="#1b2140"/>` +
    `<path d="M58 -47L58 -30" stroke="${body}" stroke-width="4"/>` +
    `<rect x="144" y="-18" width="8" height="5" fill="#fff6c9"/><rect x="0" y="-26" width="5" height="8" fill="#ff3355"/>` +
    wheelAt(32, 13) +
    wheelAt(120, 13)
  )
}

/** A sport motorcycle: low fairing, the rider tucked forward. */
function sportBike(body: string, rider: string): string {
  return (
    beam(96, -22) +
    wheelAt(14, 13) +
    wheelAt(84, 13) +
    `<path d="M14 6L36 -14L62 -16L90 -26L98 -18L84 6Z" fill="${body}"/>` +
    `<path d="M10 -16L40 -22L56 -18L28 -10Z" fill="${body}"/>` +
    `<path d="M34 -20L62 -40L78 -34" stroke="${rider}" stroke-width="10" fill="none" stroke-linecap="round"/>` +
    `<circle cx="80" cy="-40" r="9" fill="#111522"/><path d="M76 -44L88 -42" stroke="#7af0ff" stroke-width="3"/>` +
    `<path d="M40 -16L58 -2" stroke="#1a1030" stroke-width="6" stroke-linecap="round"/>` +
    `<rect x="94" y="-24" width="6" height="5" fill="#fff6c9"/><rect x="6" y="-18" width="5" height="5" fill="#ff3355"/>`
  )
}

/** A cruiser motorcycle: long and low, wide handlebars, the rider sitting upright. */
function cruiserBike(body: string, rider: string): string {
  return (
    beam(110, -26) +
    wheelAt(16, 14) +
    wheelAt(104, 14) +
    `<path d="M16 4L40 -8L80 -10L100 -4L104 4Z" fill="#2a2440"/>` +
    `<path d="M36 -10Q60 -26 86 -16L80 -8L40 -6Z" fill="${body}"/>` +
    `<path d="M86 -16L100 -40L110 -42" stroke="#c9c2e8" stroke-width="3" fill="none"/>` +
    `<path d="M44 -16L46 -50" stroke="${rider}" stroke-width="11" stroke-linecap="round"/>` +
    `<circle cx="48" cy="-60" r="9" fill="#111522"/>` +
    `<path d="M48 -42L96 -40" stroke="${rider}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M46 -12L70 -4" stroke="#1a1030" stroke-width="6" stroke-linecap="round"/>` +
    `<rect x="106" y="-28" width="6" height="6" fill="#fff6c9"/><rect x="8" y="-14" width="5" height="5" fill="#ff3355"/>`
  )
}

/**
 * One lane of traffic: each vehicle drives the same speed so none passes through another, spaced evenly over the loop.
 * `dir` 1 drives right; -1 drives left, each vehicle mirrored inside its moving group so it faces the way it goes.
 */
function lane(y: number, dir: 1 | -1, seconds: number, vehicles: readonly { svg: string; len: number }[]): string {
  const from = dir > 0 ? -320 : W + 320
  const to = dir > 0 ? W + 320 : -320
  const name = dir > 0 ? 'n-drive-r' : 'n-drive-l'
  return (
    `<style>@keyframes ${name}{from{transform:translateX(${from}px)}to{transform:translateX(${to}px)}}</style>` +
    vehicles
      .map((v, i) => {
        const delay = r1((seconds / vehicles.length) * i)
        const face = dir > 0 ? v.svg : `<g transform="translate(${v.len} 0) scale(-1 1)">${v.svg}</g>`
        return `<g transform="translate(0 ${y})"><g style="animation:${name} ${seconds}s linear infinite;animation-delay:-${delay}s">${face}</g></g>`
      })
      .join('')
  )
}

/**
 * A person walking right, feet at the origin, about 46 tall: head, torso, swinging arms and legs (two poses that
 * alternate). `shirt` colours the torso so the crowd varies.
 */
function walker(shirt: string): string {
  const skin = '#3a2440'
  return (
    `<circle cx="0" cy="-40" r="5" fill="${skin}"/>` +
    `<rect x="-5" y="-34" width="10" height="17" rx="3" fill="${shirt}"/>` +
    `<g class="n-step-a"><path d="M-2 -18L-7 0M2 -18L6 0" stroke="#1a1030" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M-4 -31L-8 -20M4 -31L8 -21" stroke="${skin}" stroke-width="3" stroke-linecap="round"/></g>` +
    `<g class="n-step-b"><path d="M-1 -18L1 0M1 -18L-1 0" stroke="#1a1030" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M-4 -31L-4 -19M4 -31L4 -19" stroke="${skin}" stroke-width="3" stroke-linecap="round"/></g>`
  )
}

/** Someone riding a bike to the right, wheels on the ground at the origin: two spinning wheels, frame, rider. */
function cyclist(jersey: string, frame: string): string {
  const wheel = (cx: number) =>
    `<g transform="translate(${cx} -11)"><circle r="11" fill="none" stroke="#c9c2e8" stroke-width="2.5"/>` +
    `<g class="n-spin"><path d="M-10 0H10M0 -10V10" stroke="#8a83a8" stroke-width="1.2"/></g></g>`
  return (
    wheel(-16) +
    wheel(18) +
    `<path d="M-16 -11L-2 -11L10 -26L-6 -26Z M10 -26L18 -11 M-6 -26L-8 -30 M10 -26L9 -32" stroke="${frame}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>` +
    `<path d="M-6 -30L4 -46" stroke="${jersey}" stroke-width="8" stroke-linecap="round"/>` +
    `<circle cx="6" cy="-51" r="5" fill="#3a2440"/>` +
    `<path d="M2 -43L10 -32" stroke="#3a2440" stroke-width="3" stroke-linecap="round"/>` +
    `<g class="n-pedal"><path d="M-6 -28L-2 -11" stroke="#1a1030" stroke-width="4" stroke-linecap="round"/></g>`
  )
}

/**
 * A beachgoer walking right in swimwear, feet at the origin, about 52 tall, legs swapping poses as they step.
 * `kind` "two-piece": hair in a bun, a two-piece swimsuit, a towel over one shoulder. "shorts": board shorts and a
 * surfboard carried under the arm.
 */
function beachgoer(kind: 'two-piece' | 'shorts', swim: string, skin: string): string {
  const legs =
    `<g class="n-step-a"><path d="M-2 -22L-7 0M2 -22L6 0" stroke="${skin}" stroke-width="4" stroke-linecap="round"/></g>` +
    `<g class="n-step-b"><path d="M-1 -22L1 0M1 -22L-1 0" stroke="${skin}" stroke-width="4" stroke-linecap="round"/></g>`
  if (kind === 'two-piece') {
    return (
      legs +
      `<rect x="-5" y="-40" width="10" height="19" rx="4" fill="${skin}"/>` +
      `<rect x="-5" y="-36" width="10" height="5" rx="2" fill="${swim}"/>` +
      `<rect x="-5" y="-25" width="10" height="5" rx="2" fill="${swim}"/>` +
      `<path d="M-4 -38L-8 -24M4 -38L8 -25" stroke="${skin}" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M3 -40L7 -24" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/>` +
      `<circle cx="0" cy="-46" r="5.5" fill="${skin}"/>` +
      `<path d="M-5 -49Q0 -55 5 -49" fill="none" stroke="#3a1d12" stroke-width="3"/><circle cx="-4" cy="-52" r="3" fill="#3a1d12"/>`
    )
  }
  return (
    legs +
    `<rect x="-6" y="-42" width="12" height="20" rx="4" fill="${skin}"/>` +
    `<rect x="-6" y="-25" width="12" height="8" rx="2" fill="${swim}"/>` +
    `<circle cx="0" cy="-48" r="5.5" fill="${skin}"/>` +
    `<path d="M-5 -51Q0 -56 5 -51" fill="none" stroke="#2a1608" stroke-width="3"/>` +
    // The surfboard under his arm, then the arm holding it.
    `<rect x="-26" y="-36" width="52" height="9" rx="4.5" fill="#f4f1ff"/><rect x="-26" y="-33" width="52" height="2" fill="${swim}"/>` +
    `<path d="M4 -40L10 -30" stroke="${skin}" stroke-width="3" stroke-linecap="round"/>`
  )
}

/** A helicopter flying right: cabin, tail boom, skids, a spinning main rotor, and a blinking red beacon. */
function helicopter(): string {
  return (
    `<path d="M-46 -6L-8 -8L-8 -2L-44 -2Z" fill="#14091f"/>` +
    `<path d="M-50 -16L-44 -6L-40 -6L-44 -16Z" fill="#14091f"/>` +
    `<path d="M-12 -14Q-10 -22 6 -22Q26 -22 30 -10Q30 2 12 4L-10 4Q-14 -4 -12 -14Z" fill="#1d1030"/>` +
    `<path d="M10 -18Q24 -18 27 -9L12 -9Z" fill="#7af0ff" opacity="0.55"/>` +
    `<path d="M-6 8H24M-2 4V8M18 4V8" stroke="#14091f" stroke-width="2"/>` +
    `<rect x="6" y="-27" width="3" height="5" fill="#14091f"/>` +
    `<g transform="translate(7 -27)"><g class="n-rotor"><rect x="-44" y="-1.5" width="88" height="3" fill="#2b1840"/></g></g>` +
    `<circle class="n-blink" cx="-48" cy="-16" r="2.5" fill="#ff3355"/>` +
    // The searchlight, a soft cone toward the ground.
    `<path d="M14 4L-10 120L60 120Z" fill="#fff2b3" opacity="0.08"/>`
  )
}

/** A jet airliner flying left, high up: a dark silhouette with blinking wing lights and a faint trail. */
function airliner(): string {
  return (
    `<path d="M60 -1L180 -2" stroke="#f4e8ff" stroke-width="2" opacity="0.18"/>` +
    `<path d="M-40 0Q-44 -4 -36 -5L40 -5L54 -14L60 -14L56 -4Q60 0 56 2L-36 3Q-44 3 -40 0Z" fill="#1a0e2c"/>` +
    `<path d="M-2 -3L20 -22L28 -22L18 -3Z M-2 1L18 16L26 16L16 1Z" fill="#1a0e2c"/>` +
    `<circle class="n-blink" cx="24" cy="-21" r="1.8" fill="#ff3355"/>` +
    `<circle class="n-blink" style="animation-delay:-0.5s" cx="22" cy="15" r="1.8" fill="#45ff8a"/>` +
    `<circle class="n-blink" style="animation-delay:-0.25s" cx="56" cy="-14" r="1.8" fill="#ffffff"/>`
  )
}

/** A palm tree silhouette, its fronds swaying, rooted at (x, base), `h` tall. */
function palm(x: number, base: number, h: number, lean: number, delay: number): string {
  const top = base - h
  const fronds = [-150, -115, -70, -25, 15, 50]
    .map(a => {
      const r = (a * Math.PI) / 180
      const ex = Math.cos(r) * 120
      const ey = Math.sin(r) * 60 + 40
      return `<path d="M0 0Q${r1(ex * 0.5)} ${r1(ey * 0.2 - 30)} ${r1(ex)} ${r1(ey)}" stroke="#12081f" stroke-width="10" fill="none" stroke-linecap="round"/>`
    })
    .join('')
  return (
    `<path d="M${x - 10} ${base}Q${x + lean * 0.4} ${base - h * 0.5} ${x + lean} ${top}L${x + lean + 10} ${top}Q${x + lean * 0.4 + 14} ${base - h * 0.5} ${x + 12} ${base}Z" fill="#12081f"/>` +
    `<g transform="translate(${x + lean + 5} ${top})"><g class="n-sway" style="animation-delay:-${delay}s">${fronds}</g></g>`
  )
}

/**
 * Neon Coast: an original late-night city by the sea. A striped synthwave sun sets behind a skyline with flickering
 * windows and one neon sign, palms sway along a coastal highway, and sports cars cruise past with their lights on.
 */
export function neonCoastSvg(vanBadge?: string): string {
  const badge = cleanBadge(vanBadge)
  const horizon = 640
  const rnd = seeded(23)
  let stars = ''
  for (let i = 0; i < 60; i += 1) {
    stars += `<circle class="n-tw" style="animation-delay:-${r1(rnd() * 6)}s" cx="${r1(rnd() * W)}" cy="${r1(rnd() * 330)}" r="${r1(0.8 + rnd() * 1.3)}"/>`
  }
  // The skyline: towers of seeded heights, windows lit at random, some flickering.
  let towers = ''
  let windows = ''
  let x = -10
  while (x < W) {
    const w = 50 + Math.floor(rnd() * 70)
    // Low buildings in the middle, so the setting sun shows between the towers.
    const mid = x + w > 560 && x < 1040
    const h = mid ? 30 + Math.floor(rnd() * 50) : 90 + Math.floor(rnd() * 230)
    const top = horizon - h
    towers += `<rect x="${x}" y="${top}" width="${w}" height="${h + 2}" fill="${rnd() < 0.5 ? '#1c0f33' : '#241341'}"/>`
    for (let wy = top + 14; wy < horizon - 12; wy += 18) {
      for (let wx = x + 8; wx < x + w - 10; wx += 14) {
        const lit = rnd()
        if (lit < 0.28) windows += `<rect x="${wx}" y="${wy}" width="6" height="8" fill="#ffd27a" opacity="0.85"/>`
        else if (lit < 0.32) windows += `<rect class="n-flick" style="animation-delay:-${r1(rnd() * 5)}s" x="${wx}" y="${wy}" width="6" height="8" fill="#7af0ff"/>`
      }
    }
    x += w + 6
  }
  const sun =
    `<circle cx="800" cy="${horizon - 70}" r="190" fill="url(#n-sun)"/>` +
    [0, 1, 2, 3, 4, 5].map(i => `<rect x="600" y="${horizon - 70 + 20 + i * 26}" width="400" height="${4 + i * 3}" fill="url(#n-sky)"/>`).join('')
  const sign =
    `<g transform="translate(250 ${horizon - 230})"><rect x="-6" y="-6" width="172" height="58" rx="10" fill="none" stroke="#ff4fd8" stroke-width="4" class="n-buzz"/>` +
    `<text x="80" y="32" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="30" letter-spacing="4" fill="#ff8ae6" class="n-buzz">NIGHTS</text></g>`
  const road = horizon + 70
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<defs>` +
    `<linearGradient id="n-sky" x1="0" y1="0" x2="0" y2="${horizon}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#120626"/><stop offset="0.45" stop-color="#4a1458"/><stop offset="0.8" stop-color="#c93a6e"/><stop offset="1" stop-color="#ff9a5a"/></linearGradient>` +
    `<linearGradient id="n-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe46b"/><stop offset="0.55" stop-color="#ff8a4c"/><stop offset="1" stop-color="#ff3c8e"/></linearGradient>` +
    `<linearGradient id="n-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1550"/><stop offset="1" stop-color="#0c0820"/></linearGradient>` +
    `</defs>` +
    `<style>` +
    `.n-tw{fill:#f4e8ff;animation:n-tw 6s ease-in-out infinite}@keyframes n-tw{0%,100%{opacity:.9}50%{opacity:.3}}` +
    `.n-flick{animation:n-flick 5s steps(1) infinite}@keyframes n-flick{0%,62%,70%,100%{opacity:1}64%,68%{opacity:.15}}` +
    `.n-buzz{animation:n-buzz 7s steps(1) infinite}@keyframes n-buzz{0%,91%,95%,100%{opacity:1}92%,94%{opacity:.35}}` +
    `.n-sway{animation:n-sway 6s ease-in-out infinite alternate}@keyframes n-sway{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}` +
    `.n-lane{animation:n-lane 1.2s linear infinite}@keyframes n-lane{from{transform:translateX(0)}to{transform:translateX(-120px)}}` +
    `.n-wave{animation:n-wave 5s ease-in-out infinite alternate}@keyframes n-wave{from{transform:translateX(-20px)}to{transform:translateX(20px)}}` +
    // Walkers take about a minute to cross; cyclists about 18 s. Legs swap poses, wheels and pedals turn.
    `.n-walk-r{animation:n-walk-r 60s linear infinite}@keyframes n-walk-r{from{transform:translateX(-60px)}to{transform:translateX(1660px)}}` +
    `.n-walk-l{animation:n-walk-l 66s linear infinite}@keyframes n-walk-l{from{transform:translateX(1660px)}to{transform:translateX(-60px)}}` +
    `.n-bike-r{animation:n-bike-r 18s linear infinite}@keyframes n-bike-r{from{transform:translateX(-80px)}to{transform:translateX(1680px)}}` +
    `.n-bike-l{animation:n-bike-l 21s linear infinite}@keyframes n-bike-l{from{transform:translateX(1680px)}to{transform:translateX(-80px)}}` +
    `.n-step-a{animation:n-step-a 0.7s steps(1) infinite}@keyframes n-step-a{0%{opacity:1}50%{opacity:0}}` +
    `.n-step-b{opacity:0;animation:n-step-b 0.7s steps(1) infinite}@keyframes n-step-b{0%{opacity:0}50%{opacity:1}}` +
    `.n-spin{animation:n-spin 0.6s linear infinite}@keyframes n-spin{to{transform:rotate(360deg)}}` +
    `.n-pedal{transform-origin:-4px -20px;animation:n-pedal 0.6s ease-in-out infinite alternate}@keyframes n-pedal{from{transform:rotate(-18deg)}to{transform:rotate(18deg)}}` +
    // Beachgoers stroll the sand; a helicopter crosses low with its rotor spinning, an airliner crosses high.
    `.n-beach-r{animation:n-beach-r 75s linear infinite}@keyframes n-beach-r{from{transform:translateX(-80px)}to{transform:translateX(1680px)}}` +
    `.n-beach-l{animation:n-beach-l 82s linear infinite}@keyframes n-beach-l{from{transform:translateX(1680px)}to{transform:translateX(-80px)}}` +
    `.n-heli{animation:n-heli 34s linear infinite}@keyframes n-heli{from{transform:translate(-160px,0)}50%{transform:translate(800px,-24px)}to{transform:translate(1760px,0)}}` +
    `.n-rotor{animation:n-rotor 0.18s linear infinite}@keyframes n-rotor{0%,100%{transform:scaleX(1)}50%{transform:scaleX(0.15)}}` +
    `.n-blink{animation:n-blink 1.1s steps(1) infinite}@keyframes n-blink{0%,60%{opacity:1}61%,100%{opacity:0.1}}` +
    `.n-jet{animation:n-jet 52s linear infinite}@keyframes n-jet{from{transform:translateX(1800px)}to{transform:translateX(-260px)}}` +
    `</style>` +
    `<rect width="${W}" height="${horizon}" fill="url(#n-sky)"/>` +
    stars +
    `<g transform="translate(0 120)"><g class="n-jet">${airliner()}</g></g>` +
    `<g transform="translate(0 230)"><g class="n-heli" style="animation-delay:-9s">${helicopter()}</g></g>` +
    sun +
    towers +
    windows +
    sign +
    // The sidewalk in front of the towers, with people strolling both ways and cyclists passing, then the highway.
    `<rect y="${horizon}" width="${W}" height="40" fill="#2a1a44"/>` +
    `<rect y="${horizon + 36}" width="${W}" height="4" fill="#45e6ff" opacity="0.35"/>` +
    [
      { shirt: '#ff8ae6', cls: 'n-walk-r', delay: 0 },
      { shirt: '#7af0ff', cls: 'n-walk-r', delay: 23 },
      { shirt: '#ffd27a', cls: 'n-walk-l', delay: 9 },
      { shirt: '#b28cff', cls: 'n-walk-l', delay: 34 },
      { shirt: '#ff6b6b', cls: 'n-walk-r', delay: 47 },
    ]
      .map(
        p =>
          `<g transform="translate(0 ${horizon + 34})"><g class="${p.cls}" style="animation-delay:-${p.delay}s">` +
          (p.cls === 'n-walk-l' ? `<g transform="scale(-1 1)">${walker(p.shirt)}</g>` : walker(p.shirt)) +
          `</g></g>`,
      )
      .join('') +
    [
      { jersey: '#ffe46b', frame: '#ff2e88', cls: 'n-bike-r', delay: 0 },
      { jersey: '#45e6ff', frame: '#ffd27a', cls: 'n-bike-l', delay: 11 },
    ]
      .map(
        b =>
          `<g transform="translate(0 ${horizon + 36})"><g class="${b.cls}" style="animation-delay:-${b.delay}s">` +
          (b.cls === 'n-bike-l' ? `<g transform="scale(-1 1)">${cyclist(b.jersey, b.frame)}</g>` : cyclist(b.jersey, b.frame)) +
          `</g></g>`,
      )
      .join('') +
    `<rect y="${horizon + 40}" width="${W}" height="110" fill="#1d1b2e"/>` +
    `<rect y="${horizon + 40}" width="${W}" height="4" fill="#ff4fd8" opacity="0.7"/>` +
    `<rect y="${horizon + 146}" width="${W}" height="4" fill="#45e6ff" opacity="0.7"/>` +
    `<g class="n-lane">${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 120}" y="${road + 22}" width="60" height="5" fill="#ffd27a" opacity="0.8"/>`).join('')}</g>` +
    // Two lanes of mixed traffic: cars, motorcycles, a van, a pickup and a hatchback, one lane each way.
    lane(road + 8, 1, 15, [
      { svg: neonCar('#ff2e88', '#7af0ff'), len: 200 },
      { svg: sportBike('#45e6ff', '#ff4fd8'), len: 100 },
      // The van carries a badge when one is set on this computer (/theme-shuffle van <text>); else it's plain white.
      { svg: badge === '' ? neonVan('#e8e4f2', '#ff4fd8') : badgeVan(badge), len: 206 },
      { svg: cruiserBike('#ffb347', '#3a2a5a'), len: 112 },
    ]) +
    lane(road + 62, -1, 18, [
      { svg: neonCar('#2ec5ff', '#ff8ae6'), len: 200 },
      { svg: neonPickup('#ff7a3d', '#ffe46b'), len: 208 },
      { svg: sportBike('#ffe46b', '#45e6ff'), len: 100 },
      { svg: neonHatch('#b28cff'), len: 152 },
      { svg: cruiserBike('#ff3c8e', '#2a1a44'), len: 112 },
    ]) +
    // A strip of beach below the road, then the sea, with the sun's light on it.
    `<rect y="${horizon + 150}" width="${W}" height="44" fill="#4a2a3e"/>` +
    `<rect y="${horizon + 150}" width="${W}" height="3" fill="#6b3a52"/>` +
    `<rect y="${horizon + 194}" width="${W}" height="${H - horizon - 194}" fill="url(#n-sea)"/>` +
    `<rect y="${horizon + 192}" width="${W}" height="3" fill="#ffd2e6" opacity="0.35" class="n-wave"/>` +
    `<g class="n-wave">${[0, 1, 2, 3, 4].map(i => `<rect x="${660 + i * 14}" y="${horizon + 212 + i * 24}" width="${280 - i * 28}" height="4" fill="#ff8a4c" opacity="${r1(0.6 - i * 0.1)}"/>`).join('')}</g>` +
    palm(90, horizon + 150, 360, 40, 0) +
    palm(250, horizon + 150, 280, -30, 1.7) +
    palm(1400, horizon + 150, 330, -45, 0.9) +
    palm(1540, horizon + 150, 260, 25, 2.6) +
    // People strolling along the beach in swimwear, both ways.
    [
      { kind: 'two-piece' as const, swim: '#ff4fd8', skin: '#c98a6b', cls: 'n-beach-r', delay: 6 },
      { kind: 'shorts' as const, swim: '#45e6ff', skin: '#a86a4c', cls: 'n-beach-l', delay: 20 },
      { kind: 'two-piece' as const, swim: '#ffd27a', skin: '#8a5a44', cls: 'n-beach-l', delay: 55 },
      { kind: 'shorts' as const, swim: '#ff7a3d', skin: '#d6a07e', cls: 'n-beach-r', delay: 44 },
    ]
      .map(
        b =>
          `<g transform="translate(0 ${horizon + 184})"><g class="${b.cls}" style="animation-delay:-${b.delay}s">` +
          (b.cls === 'n-beach-l'
            ? `<g transform="scale(-1 1)">${beachgoer(b.kind, b.swim, b.skin)}</g>`
            : beachgoer(b.kind, b.swim, b.skin)) +
          `</g></g>`,
      )
      .join('') +
    `</svg>`
  )
}

export const CUSTOM_THEMES: readonly ShuffleTheme[] = [
  {
    id: 'snowdrift',
    title: 'Snowdrift',
    blurb: 'Night snowfall that piles up as the context window fills; a sign keeps the count.',
    window: 'dark',
    glass: { blur: 16, tint: '#101a38', opacity: 0.5 },
    scene: () => snowdriftSvg({ context: 20 }),
    live: snowdriftSvg,
  },
  {
    id: 'pixel-meadow',
    title: 'Pixel Meadow',
    blurb: 'A sunny retro platformer: Pip hops past brick ledges, bumping star blocks and a stump where a snapping flower peeks out.',
    window: 'light',
    glass: { blur: 14, tint: '#eaf6ff', opacity: 0.55 },
    scene: () => pixelMeadowSvg(),
  },
  {
    id: 'neon-coast',
    title: 'Neon Coast',
    blurb: 'A late-night city by the sea: a striped sunset, a flickering skyline, people strolling and cycling, and mixed traffic cruising the coast road.',
    window: 'dark',
    glass: { blur: 16, tint: '#1a0b2e', opacity: 0.55 },
    scene: () => neonCoastSvg(),
  },
]
