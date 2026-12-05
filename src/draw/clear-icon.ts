import type { Clear } from '@/stores/clears'

export type ClearIconShape = 'diamond' | 'star'

type Stops = readonly (readonly [number, string])[]

const OUTLINE = '#44445e'
const HIGHLIGHT = 'rgba(255, 255, 255, 0.92)'
const FILLS: Record<Clear, Stops> = {
  fc: [
    [0, '#ffe2fb'],
    [0.15, '#ffd4f9'],
    [0.4, '#ffbcf9'],
    [0.55, '#ffabfb'],
    [0.75, '#ff99fd'],
    [1, '#ff84fb'],
  ],
  ap: [
    [0, '#ffc4f8'],
    [0.15, '#fa9bf4'],
    [0.36, '#f49cf9'],
    [0.42, '#e69bfd'],
    [0.5, '#c3abfe'],
    [0.58, '#9bbfff'],
    [0.66, '#6fdbfc'],
    [0.75, '#30f1dc'],
    [0.85, '#00fcbb'],
    [1, '#00e2b9'],
  ],
}
const SHADES: Record<Clear, readonly [string, string]> = {
  fc: ['#ff74ec', '#ff4fe2'],
  ap: ['#1cc2ff', '#00d9b5'],
}

interface Highlight {
  path: Path2D
  width: number
}

interface IconGeometry {
  body: Path2D
  highlights: readonly Highlight[]
  shade: Path2D
  outline: number
  top: number
  bottom: number
}

function diamond(
  cx: number,
  cy: number,
  r: number,
  size: number,
): IconGeometry {
  const body = new Path2D()
  body.moveTo(cx, cy - r)
  body.lineTo(cx + r, cy)
  body.lineTo(cx, cy + r)
  body.lineTo(cx - r, cy)
  body.closePath()
  const highlight = new Path2D()
  highlight.moveTo(cx - r, cy)
  highlight.lineTo(cx, cy - r)
  const shade = new Path2D()
  shade.moveTo(cx - r, cy)
  shade.lineTo(cx, cy + r)
  shade.lineTo(cx + r, cy)
  return {
    body,
    highlights: [{ path: highlight, width: size * 0.08 }],
    shade,
    outline: size * 0.18,
    top: cy - r,
    bottom: cy + r,
  }
}

function star(cx: number, cy: number, size: number): IconGeometry {
  const r = size * 0.32
  const notch = size * 0.09
  const side = size * 0.08
  const [l, t, rt, b] = [cx - r, cy - r, cx + r, cy + r]

  const body = new Path2D()
  body.moveTo(l, t)
  body.lineTo(cx, t + notch)
  body.lineTo(rt, t)
  body.quadraticCurveTo(rt - side * 2, cy, rt, b)
  body.lineTo(cx, b - notch)
  body.lineTo(l, b)
  body.quadraticCurveTo(l + side * 2, cy, l, t)
  body.closePath()
  const topEdge = new Path2D()
  topEdge.moveTo(l, t)
  topEdge.lineTo(cx, t + notch)
  topEdge.lineTo(rt, t)
  const leftEdge = new Path2D()
  leftEdge.moveTo(l + side, cy)
  leftEdge.quadraticCurveTo(l + side, (cy + b) / 2, l, b)
  const shade = new Path2D()
  shade.moveTo(l, b)
  shade.lineTo(cx, b - notch)
  shade.lineTo(rt, b)
  return {
    body,
    highlights: [
      { path: topEdge, width: size * 0.11 },
      { path: leftEdge, width: size * 0.08 },
    ],
    shade,
    outline: size * 0.22,
    top: t,
    bottom: b,
  }
}

function iconGeometry(
  shape: ClearIconShape,
  x: number,
  y: number,
  size: number,
): IconGeometry {
  const cx = x + size / 2
  const cy = y + size / 2
  return shape === 'diamond'
    ? diamond(cx, cy, size * 0.37, size)
    : star(cx, cy, size)
}

export const clearIconBody = (
  shape: ClearIconShape,
  x: number,
  y: number,
  size: number,
): Path2D => iconGeometry(shape, x, y, size).body

export function drawClearIcon(
  ctx: CanvasRenderingContext2D,
  clear: Clear,
  shape: ClearIconShape,
  x: number,
  y: number,
  size: number,
): void {
  const icon = iconGeometry(shape, x, y, size)
  const cy = y + size / 2

  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.fillStyle = OUTLINE
  ctx.strokeStyle = OUTLINE
  ctx.lineWidth = icon.outline
  ctx.fill(icon.body)
  ctx.stroke(icon.body)

  const fill = ctx.createLinearGradient(0, icon.top, 0, icon.bottom)
  for (const [at, color] of FILLS[clear]) fill.addColorStop(at, color)
  ctx.fillStyle = fill
  ctx.fill(icon.body)
  ctx.clip(icon.body)

  const [from, to] = SHADES[clear]
  const shade = ctx.createLinearGradient(0, cy, 0, icon.bottom)
  shade.addColorStop(0, from)
  shade.addColorStop(1, to)
  ctx.strokeStyle = shade
  ctx.lineWidth = size * 0.15
  ctx.stroke(icon.shade)
  ctx.strokeStyle = HIGHLIGHT
  for (const { path, width } of icon.highlights) {
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  ctx.restore()
}
