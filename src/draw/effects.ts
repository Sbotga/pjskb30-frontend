import {
  type BadgeLayout,
  type Box,
  type CardLayout,
  font,
  type ImageLayout,
} from '@/draw/b30'
import { clearIconBody } from '@/draw/clear-icon'
import { AP_COLORS } from '@/lib/charts'
import type { AnimationEffects } from '@/stores/image-options'

const RATING_SWEEP = 0.3
const GLINT_START = 0.05
const GLINT_STAGGER = 0.3
const GLINT_LENGTH = 0.25
const SPARKS_PER_CARD = 2
const SPARK_LIFE = 0.2
const SPARK_SIZE = 7
const SHINE_ANGLE = Math.atan2(0.5, 1)

const wrap = (t: number): number => ((t % 1) + 1) % 1
const smooth = (t: number): number => t * t * (3 - 2 * t)

function mixHex(from: string, to: string, t: number): string {
  const channel = (hex: string, i: number) =>
    Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const mixed = [0, 1, 2].map((i) =>
    Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * t),
  )
  return `rgb(${mixed.join(', ')})`
}

const random = (seed: number): number => {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function sweep(phase: number, start: number, length: number): number | null {
  const t = wrap(phase - start)
  return t < length ? smooth(t / length) : null
}

function shine(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h }: Box,
  u: number,
  alpha: number,
): CanvasGradient {
  const ux = Math.cos(SHINE_ANGLE)
  const uy = Math.sin(SHINE_ANGLE)
  const span = w * ux + h * uy
  const band = Math.max(span * 0.18, 8)
  const start = -band
  const end = span + band
  const center = start + (end - start) * u
  const at = (v: number) =>
    Math.min(Math.max((v - start) / (end - start), 0), 1)
  const g = ctx.createLinearGradient(
    x + ux * start,
    y + uy * start,
    x + ux * end,
    y + uy * end,
  )
  g.addColorStop(at(center - band), 'rgba(255, 255, 255, 0)')
  g.addColorStop(at(center), `rgba(255, 255, 255, ${alpha})`)
  g.addColorStop(at(center + band), 'rgba(255, 255, 255, 0)')
  return g
}

function badgeShape({ shape }: BadgeLayout): Path2D {
  if (shape.kind === 'icon') {
    return clearIconBody(shape.icon, shape.x, shape.y, shape.size)
  }
  const path = new Path2D()
  path.roundRect(shape.x, shape.y, shape.w, shape.h, shape.h / 2)
  return path
}

function badgeGlint(
  ctx: CanvasRenderingContext2D,
  layout: ImageLayout,
  card: CardLayout,
  phase: number,
): void {
  const { badge } = card
  if (!badge || card.entry.clear !== 'ap') return
  const diagonal =
    (card.column + card.row) / Math.max(layout.columns + layout.rows - 2, 1)
  const u = sweep(phase, GLINT_START + diagonal * GLINT_STAGGER, GLINT_LENGTH)
  if (u === null) return

  ctx.save()
  ctx.clip(badgeShape(badge))
  ctx.fillStyle = shine(ctx, badge.bounds, u, 0.85)
  ctx.fillRect(badge.bounds.x, badge.bounds.y, badge.bounds.w, badge.bounds.h)
  ctx.restore()

  if (!badge.text) return
  ctx.font = font(800, 17)
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = shine(ctx, badge.bounds, u, 0.95)
  ctx.fillText(card.entry.clear.toUpperCase(), badge.text.right, badge.text.y)
}

function ratingShimmer(
  ctx: CanvasRenderingContext2D,
  { rating }: ImageLayout,
  phase: number,
): void {
  const u = sweep(phase, 0, RATING_SWEEP)
  if (u === null) return
  ctx.font = font(800, rating.size)
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = shine(
    ctx,
    {
      x: rating.right - rating.width,
      y: rating.baseline - rating.size * 0.78,
      w: rating.width,
      h: rating.size * 0.84,
    },
    u,
    0.9,
  )
  ctx.fillText(rating.text, rating.right, rating.baseline)
}

function borderFlow(
  ctx: CanvasRenderingContext2D,
  card: CardLayout,
  phase: number,
): void {
  if (card.entry.clear !== 'ap') return
  const g = ctx.createConicGradient(
    phase * Math.PI * 2,
    card.x + card.w / 2,
    card.y + card.h / 2,
  )
  g.addColorStop(0, AP_COLORS[0])
  g.addColorStop(0.5, AP_COLORS[1])
  g.addColorStop(1, AP_COLORS[0])
  ctx.lineWidth = card.border + 0.5
  ctx.strokeStyle = g
  ctx.beginPath()
  ctx.roundRect(card.x, card.y, card.w, card.h, card.radius)
  ctx.stroke()
}

function sparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  glow: string,
  scale: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.shadowColor = glow
  ctx.shadowBlur = 4 * scale
  ctx.fillStyle = '#ffffff'
  ctx.fill()
}

function twinkle(
  ctx: CanvasRenderingContext2D,
  card: CardLayout,
  index: number,
  phase: number,
  scale: number,
): void {
  const { badge } = card
  if (!badge || card.entry.clear !== 'ap') return
  const target =
    badge.shape.kind === 'icon'
      ? {
          x: badge.shape.x,
          y: badge.shape.y,
          w: badge.shape.size,
          h: badge.shape.size,
        }
      : badge.shape
  ctx.save()
  for (let k = 0; k < SPARKS_PER_CARD; k++) {
    const seed = index * 31 + k * 7 + 1
    const life = wrap(phase - random(seed)) / SPARK_LIFE
    if (life >= 1) continue
    const angle = random(seed + 2) * Math.PI * 2
    const x = target.x + target.w / 2 + Math.cos(angle) * (target.w / 2 + 2)
    const y = target.y + target.h / 2 + Math.sin(angle) * (target.h / 2 + 2)
    const size = Math.sin(Math.PI * life) * SPARK_SIZE
    ctx.globalAlpha = Math.sin(Math.PI * life)
    sparkle(ctx, x, y, size, AP_COLORS[1], scale)
  }
  ctx.restore()
}

function apGlow(
  ctx: CanvasRenderingContext2D,
  layout: ImageLayout,
  phase: number,
): void {
  const glowing = layout.cards.filter((c) => c.entry.clear === 'ap')
  if (!glowing.length) return
  const pulse = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2)
  const outside = new Path2D()
  outside.rect(0, 0, layout.width, layout.height)
  for (const c of layout.cards) outside.roundRect(c.x, c.y, c.w, c.h, c.radius)

  ctx.save()
  ctx.clip(outside, 'evenodd')
  const color = mixHex(AP_COLORS[0], AP_COLORS[1], pulse)
  ctx.shadowColor = color
  ctx.shadowBlur = (8 + 14 * pulse) * layout.scale
  ctx.globalAlpha = 0.35 + 0.55 * pulse
  ctx.fillStyle = color
  for (const card of glowing) {
    ctx.beginPath()
    ctx.roundRect(card.x, card.y, card.w, card.h, card.radius)
    ctx.fill()
  }
  ctx.restore()
}

function drawEffects(
  ctx: CanvasRenderingContext2D,
  layout: ImageLayout,
  effects: AnimationEffects,
  phase: number,
): void {
  if (effects.apGlow) apGlow(ctx, layout, phase)
  layout.cards.forEach((card, index) => {
    if (effects.borderFlow) borderFlow(ctx, card, phase)
    if (effects.badgeGlint) badgeGlint(ctx, layout, card, phase)
    if (effects.twinkle) twinkle(ctx, card, index, phase, layout.scale)
  })
  if (effects.ratingShimmer) ratingShimmer(ctx, layout, phase)
}

export function drawFrame(
  target: HTMLCanvasElement,
  base: HTMLCanvasElement,
  layout: ImageLayout,
  effects: AnimationEffects,
  phase: number,
): void {
  if (target.width !== base.width) target.width = base.width
  if (target.height !== base.height) target.height = base.height
  const ctx = target.getContext('2d')
  if (!ctx) return
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(base, 0, 0)
  ctx.setTransform(layout.scale, 0, 0, layout.scale, 0, 0)
  drawEffects(ctx, layout, effects, phase)
}
