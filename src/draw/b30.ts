import { type ClearIconShape, drawClearIcon } from '@/draw/clear-icon'
import type { FontRequest } from '@/hooks/use-canvas-fonts'
import type { B30, B30Entry } from '@/lib/b30'
import { backgroundBlur, cropArea, type Rect } from '@/lib/backgrounds'
import {
  AP_COLORS,
  chartTitle,
  DIFFICULTY_COLORS,
  FC_COLOR,
  levelLabel,
} from '@/lib/charts'
import { formatDate } from '@/lib/dates'
import { FONT_STACKS, type Script, scriptOf } from '@/lib/fonts'
import {
  type BackgroundOptions,
  type CardStyle,
  type DateFormat,
  GAME_TITLES,
  type GameTitle,
  type ImageOptions,
  type ImageTheme,
  resolveGrid,
} from '@/stores/image-options'
import type { TitleLanguage } from '@/stores/settings'

export const SCALE = 2
const PAD = 40
const GAP = 18
const MIN_WIDTH = 760
const RATING_BLOCK = 300
const FOOTER = 70
const CARD_SIZES = {
  detailed: { w: 440, h: 128 },
  compact: { w: 200, h: 200 },
} as const
const ICON_SIZES = { detailed: 34, compact: 40 } as const
const DETAILED_JACKET = CARD_SIZES.detailed.h - 24

export const jacketPixels = (cardStyle: CardStyle): number =>
  cardStyle === 'compact' ? CARD_SIZES.compact.w : DETAILED_JACKET
const PROFILE_COLUMN = 372
const PROFILE_GAP = 36
const COMMENT_GAP = 22
const COMMENT_PAD = 18
const COMMENT_SIZE = 25
const COMMENT_LINE = 35
export const COMMENT_MAX_LINES = 4
const COMMENT_WIDTH = 336 - COMMENT_PAD * 2

interface Palette {
  background: readonly [string, string]
  card: string
  placeholder: string
  text: string
  muted: string
  border: string
  panelBorder: string
  halo: string
}

const PALETTES: Record<ImageTheme, Palette> = {
  dark: {
    background: ['#16131f', '#221d33'],
    card: 'rgba(255, 255, 255, 0.07)',
    placeholder: 'rgba(255, 255, 255, 0.08)',
    text: '#f4f1fb',
    muted: 'rgba(244, 241, 251, 0.55)',
    border: 'rgba(255, 255, 255, 0.16)',
    panelBorder: 'rgba(255, 255, 255, 0.42)',
    halo: 'rgba(12, 10, 20, 0.9)',
  },
  light: {
    background: ['#f6f3ff', '#e9f6f8'],
    card: 'rgba(255, 255, 255, 0.85)',
    placeholder: 'rgba(30, 20, 60, 0.07)',
    text: '#1d1830',
    muted: 'rgba(29, 24, 48, 0.55)',
    border: 'rgba(29, 24, 48, 0.18)',
    panelBorder: 'rgba(29, 24, 48, 0.38)',
    halo: 'rgba(255, 255, 255, 0.95)',
  },
}

export interface ProfileDrawing {
  image: HTMLImageElement
  side: 'left' | 'right'
  comment: string
}

export type ProfileContent = Pick<ProfileDrawing, 'image' | 'comment'>

interface ProfileBlock extends ProfileContent {
  lines: string[]
  width: number
  height: number
  commentHeight: number
}

export interface ProfileImageOptions {
  profile: ProfileContent
  theme: ImageTheme
  background: BackgroundOptions
  backgroundImage: HTMLImageElement | null
  dateFormat: DateFormat
}

export interface DrawOptions {
  b30: B30
  images: ReadonlyMap<string, CanvasImageSource>
  backgroundImage: HTMLImageElement | null
  profile: ProfileDrawing | null
  options: ImageOptions
  titleLanguage: TitleLanguage
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface BadgeLayout {
  bounds: Box
  shape:
    | ({ kind: 'tag' } & Box)
    | { kind: 'icon'; icon: ClearIconShape; x: number; y: number; size: number }
  text: { right: number; y: number; width: number } | null
}

export interface CardLayout extends Box {
  entry: B30Entry
  column: number
  row: number
  radius: number
  border: number
  badge: BadgeLayout | null
}

export interface RatingLayout {
  text: string
  size: number
  right: number
  baseline: number
  width: number
}

export interface DrawnImage {
  scale: number
  width: number
  height: number
}

export interface ImageLayout extends DrawnImage {
  columns: number
  rows: number
  cards: CardLayout[]
  rating: RatingLayout
}

interface CardContext {
  ctx: CanvasRenderingContext2D
  palette: Palette
  frost: HTMLCanvasElement | null
  images: ReadonlyMap<string, CanvasImageSource>
  options: ImageOptions
  titleLanguage: TitleLanguage
}

export const font = (
  weight: number,
  size: number,
  script: Script = 'latin',
): string => `${weight} ${size}px ${FONT_STACKS[script]}`

const LATIN_SAMPLE = `${String.fromCharCode(
  ...Array.from({ length: 95 }, (_, i) => i + 32),
)}…·×–♪`

const latinFontRequests = (): FontRequest[] =>
  [600, 700, 800].map((weight) => ({
    font: font(weight, 16),
    text: LATIN_SAMPLE,
  }))

const commentFontRequests = (comment: string): FontRequest[] =>
  comment.trim()
    ? [{ font: font(600, COMMENT_SIZE, scriptOf(comment)), text: comment }]
    : []

export function canvasFontRequests(
  b30: B30,
  gameTitle: GameTitle,
  dateFormat: DateFormat,
  titleLanguage: TitleLanguage,
  comment: string,
): FontRequest[] {
  const texts = [
    GAME_TITLES[gameTitle],
    formatDate(new Date(), dateFormat),
    ...b30.entries.map(({ chart }) => chartTitle(chart, titleLanguage)),
  ]
  return [
    ...latinFontRequests(),
    ...texts.map((text) => ({ font: font(700, 20, scriptOf(text)), text })),
    ...commentFontRequests(comment),
  ]
}

export function profileFontRequests(
  dateFormat: DateFormat,
  comment: string,
): FontRequest[] {
  const date = formatDate(new Date(), dateFormat)
  return [
    ...latinFontRequests(),
    { font: font(600, 24, scriptOf(date)), text: date },
    ...commentFontRequests(comment),
  ]
}

function wrapComment(ctx: CanvasRenderingContext2D, comment: string): string[] {
  const text = comment.trim()
  if (!text) return []
  ctx.font = font(600, COMMENT_SIZE, scriptOf(comment))
  return text
    .split(/\r?\n/)
    .flatMap((paragraph) =>
      paragraph.trim()
        ? breakLines(ctx, paragraph.trim(), COMMENT_WIDTH)
        : [''],
    )
}

function commentLines(
  ctx: CanvasRenderingContext2D,
  comment: string,
): string[] {
  const lines = wrapComment(ctx, comment)
  if (lines.length <= COMMENT_MAX_LINES) return lines
  const kept = lines.slice(0, COMMENT_MAX_LINES)
  kept[COMMENT_MAX_LINES - 1] = wrapText(
    ctx,
    `${kept[COMMENT_MAX_LINES - 1]} …`,
    [COMMENT_WIDTH],
  )[0]
  return kept
}

let measureContext: CanvasRenderingContext2D | null = null

export function commentLineCount(comment: string): number {
  measureContext ??= document.createElement('canvas').getContext('2d')
  return measureContext ? wrapComment(measureContext, comment).length : 0
}

function drawComment(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  frost: HTMLCanvasElement | null,
  lines: readonly string[],
  comment: string,
  box: Box,
): void {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(box.x, box.y, box.w, box.h, 16)
  drawFrost(ctx, frost)
  ctx.fillStyle = palette.card
  ctx.fill()
  ctx.strokeStyle = palette.panelBorder
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = palette.text
  ctx.font = font(600, COMMENT_SIZE, scriptOf(comment))
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const cap = ctx.measureText('H').actualBoundingBoxAscent
  const first = lines[0] ?? ''
  const last = lines[lines.length - 1] ?? ''
  const top = first ? ctx.measureText(first).actualBoundingBoxAscent : cap
  const bottom = last
    ? Math.max(ctx.measureText(last).actualBoundingBoxDescent, 0)
    : 0
  const ink = top + (lines.length - 1) * COMMENT_LINE + bottom
  const baseline = box.y + (box.h - ink) / 2 + top
  lines.forEach((line, i) => {
    ctx.fillText(
      line,
      box.x + (box.w - COMMENT_WIDTH) / 2,
      baseline + i * COMMENT_LINE,
    )
  })
}

function measureProfile(
  ctx: CanvasRenderingContext2D,
  { image, comment }: ProfileContent,
): ProfileBlock {
  const lines = commentLines(ctx, comment)
  const commentHeight = lines.length
    ? COMMENT_PAD * 2 +
      lines.length * COMMENT_LINE -
      (COMMENT_LINE - COMMENT_SIZE)
    : 0
  return {
    image,
    comment,
    lines,
    commentHeight,
    width: image.naturalWidth,
    height:
      image.naturalHeight + (commentHeight ? COMMENT_GAP + commentHeight : 0),
  }
}

function drawProfileBlock(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  frost: HTMLCanvasElement | null,
  block: ProfileBlock,
  x: number,
  y: number,
): void {
  const imageHeight = block.image.naturalHeight
  ctx.drawImage(block.image, x, y, block.width, imageHeight)
  if (!block.commentHeight) return
  drawComment(ctx, palette, frost, block.lines, block.comment, {
    x,
    y: y + imageHeight + COMMENT_GAP,
    w: block.width,
    h: block.commentHeight,
  })
}

function prepareCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scale: number,
): void {
  const pixelWidth = Math.round(width * scale)
  const pixelHeight = Math.round(height * scale)
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.imageSmoothingQuality = 'high'
}

const SITE_NAME = 'pjskb30.app'
const FOOTER_SIZE = 24
const FOOTER_GAP = 32

function footerWidth(
  ctx: CanvasRenderingContext2D,
  dateFormat: DateFormat,
): number {
  ctx.font = font(600, FOOTER_SIZE)
  const site = ctx.measureText(SITE_NAME).width
  const date = formatDate(new Date(), dateFormat)
  ctx.font = font(600, FOOTER_SIZE, scriptOf(date))
  return site + FOOTER_GAP + ctx.measureText(date).width
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  background: BackgroundOptions,
  dateFormat: DateFormat,
  width: number,
  height: number,
): void {
  const halo = haloFor(palette, background)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = palette.muted
  ctx.font = font(600, FOOTER_SIZE)
  ctx.textAlign = 'left'
  haloText(ctx, halo, SITE_NAME, PAD, height - 27, 6)
  const date = formatDate(new Date(), dateFormat)
  ctx.font = font(600, FOOTER_SIZE, scriptOf(date))
  ctx.textAlign = 'right'
  haloText(ctx, halo, date, width - PAD, height - 27, 6)
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
  background: BackgroundOptions,
  image: HTMLImageElement | null,
): void {
  if (background.kind === 'solid') {
    ctx.fillStyle = background.color
  } else if (background.kind === 'gradient') {
    const radians = (background.angle * Math.PI) / 180
    const dx = Math.sin(radians)
    const dy = -Math.cos(radians)
    const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2
    const g = ctx.createLinearGradient(
      width / 2 - dx * half,
      height / 2 - dy * half,
      width / 2 + dx * half,
      height / 2 + dy * half,
    )
    g.addColorStop(0, background.from)
    g.addColorStop(1, background.to)
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = gradient(ctx, 0, 0, width, height, palette.background)
  }
  ctx.fillRect(0, 0, width, height)
  if (background.kind !== 'image' || !image) return

  const area = cropArea(
    background.crop,
    image.naturalWidth,
    image.naturalHeight,
    width / height,
  )
  const blur = backgroundBlur(area.w, width)
  if (blur > 0) {
    drawBlurred(ctx, image, area, width, height, blur)
  } else {
    ctx.drawImage(image, area.x, area.y, area.w, area.h, 0, 0, width, height)
  }
  ctx.globalAlpha = background.dim
  ctx.fillStyle = palette.background[0]
  ctx.fillRect(0, 0, width, height)
  ctx.globalAlpha = 1
}

let filterSupport: boolean | undefined
const supportsFilter = (): boolean => {
  filterSupport ??=
    'filter' in (document.createElement('canvas').getContext('2d') ?? {})
  return filterSupport
}

const FROST_BLUR = 18
const BLUR_DETAIL = 4

// older safari has no canvas filters so the shrink alone does the softening
function blurredCopy(
  source: CanvasImageSource,
  area: Rect,
  width: number,
  height: number,
  radius: number,
  minShrink = 1,
): HTMLCanvasElement | null {
  const filters = supportsFilter()
  const k = Math.max(
    filters ? Math.min(radius / BLUR_DETAIL, 16) : radius,
    minShrink,
    1,
  )
  const small = document.createElement('canvas')
  small.width = Math.max(1, Math.round(width / k))
  small.height = Math.max(1, Math.round(height / k))
  const sctx = small.getContext('2d')
  if (!sctx) return null
  sctx.imageSmoothingQuality = 'high'
  const r = radius / k
  const m = filters ? r * 3 : 0
  if (filters) sctx.filter = `blur(${r}px)`
  sctx.drawImage(
    source,
    area.x,
    area.y,
    area.w,
    area.h,
    -m,
    -m,
    small.width + m * 2,
    small.height + m * 2,
  )
  return small
}

function frostLayer(ctx: CanvasRenderingContext2D): HTMLCanvasElement | null {
  const { width, height } = ctx.canvas
  return blurredCopy(
    ctx.canvas,
    { x: 0, y: 0, w: width, h: height },
    width,
    height,
    FROST_BLUR * ctx.getTransform().a,
  )
}

function drawFrost(
  ctx: CanvasRenderingContext2D,
  layer: HTMLCanvasElement | null,
): void {
  if (!layer) return
  ctx.save()
  ctx.clip()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  stretchBlurred(ctx, layer, ctx.canvas.width, ctx.canvas.height)
  ctx.restore()
}

function drawBlurred(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  area: Rect,
  width: number,
  height: number,
  blur: number,
): void {
  const scale = ctx.getTransform().a
  const pw = Math.round(width * scale)
  const layer = blurredCopy(
    image,
    area,
    pw,
    Math.round(height * scale),
    blur * scale,
    pw / area.w,
  )
  if (layer) stretchBlurred(ctx, layer, width, height)
}

function stretchBlurred(
  ctx: CanvasRenderingContext2D,
  layer: HTMLCanvasElement,
  width: number,
  height: number,
): void {
  const quality = ctx.imageSmoothingQuality
  ctx.imageSmoothingQuality = 'low'
  ctx.drawImage(layer, 0, 0, width, height)
  ctx.imageSmoothingQuality = quality
}

function gradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  [from, to]: readonly [string, string],
): CanvasGradient {
  const g = ctx.createLinearGradient(x, y, x + w, y + h)
  g.addColorStop(0, from)
  g.addColorStop(1, to)
  return g
}

function breakLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number | ((line: number) => number),
): string[] {
  const widthOf = typeof width === 'number' ? () => width : width
  const lines: string[] = []
  let line = ''
  for (const char of text) {
    const candidate = line + char
    if (!line || ctx.measureText(candidate).width <= widthOf(lines.length)) {
      line = candidate
      continue
    }
    const space = line.lastIndexOf(' ')
    if (char !== ' ' && space > 0) {
      lines.push(line.slice(0, space))
      line = line.slice(space + 1) + char
    } else {
      lines.push(line.trimEnd())
      line = char === ' ' ? '' : char
    }
  }
  if (line) lines.push(line)
  return lines
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  widths: readonly number[],
): string[] {
  const widthOf = (line: number) => widths[Math.min(line, widths.length - 1)]
  const lines = breakLines(ctx, text, widthOf)
  if (lines.length <= widths.length) return lines

  const last = widths.length - 1
  const kept = lines.slice(0, widths.length)
  let chars = Array.from(kept[last])
  while (
    chars.length &&
    ctx.measureText(`${chars.join('')}…`).width > widthOf(last)
  ) {
    chars = chars.slice(0, -1)
  }
  kept[last] = `${chars.join('').trimEnd()}…`
  return kept
}

function pill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string | CanvasGradient,
  align: 'left' | 'right',
): number {
  ctx.font = font(700, 15)
  const w = ctx.measureText(text).width + 18
  const left = align === 'left' ? x : x - w
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(left, y, w, 26, 13)
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(text, left + w / 2, y + 13.5)
  return w
}

const CUSTOM_LABEL = 'CUSTOM'

function customTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  middle: number,
  align: 'left' | 'right',
  height: number,
  fill: string,
  color: string,
): void {
  ctx.save()
  ctx.font = font(800, Math.round(height * 0.62))
  ctx.letterSpacing = '1px'
  const w = ctx.measureText(CUSTOM_LABEL).width + height * 0.7
  const left = align === 'left' ? x : x - w
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(left, middle - height / 2, w, height, height / 2)
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(CUSTOM_LABEL, left + w / 2 + 0.5, middle + 1)
  ctx.restore()
}

const TAG_HEIGHT = 26
const OUTLINE = 'rgba(0, 0, 0, 0.85)'
const TEXT_OUTLINE = 'rgba(0, 0, 0, 0.6)'
const ICON_GAP = 6

const clearLabel = ({ clear }: B30Entry): string =>
  clear === 'ap' ? 'AP' : 'FC'

const clearFill = (
  ctx: CanvasRenderingContext2D,
  { clear }: B30Entry,
  x: number,
  y: number,
  w: number,
): string | CanvasGradient =>
  clear === 'ap' ? gradient(ctx, x, y, w, TAG_HEIGHT, AP_COLORS) : FC_COLOR

function badgeTextWidth(ctx: CanvasRenderingContext2D, entry: B30Entry) {
  ctx.font = font(800, 17)
  return ctx.measureText(clearLabel(entry)).width
}

function clearBadgeWidth({ ctx, options }: CardContext, entry: B30Entry) {
  const showText = options.badgeText === 'show'
  if (options.badgeStyle === 'tag') {
    if (!showText) return TAG_HEIGHT
    ctx.font = font(700, 15)
    return ctx.measureText(clearLabel(entry)).width + 18
  }
  const icon = ICON_SIZES[options.cardStyle]
  return showText ? icon + ICON_GAP + badgeTextWidth(ctx, entry) : icon
}

function drawClearBadge(
  card: CardContext,
  entry: B30Entry,
  right: number,
  y: number,
): BadgeLayout {
  const { ctx, options } = card
  const showText = options.badgeText === 'show'
  const compact = options.cardStyle === 'compact'
  const width = clearBadgeWidth(card, entry)
  const bounds = { x: right - width, y, w: width, h: TAG_HEIGHT }
  if (options.badgeStyle === 'tag') {
    ctx.lineWidth = 4
    ctx.strokeStyle = OUTLINE
    ctx.beginPath()
    ctx.roundRect(bounds.x, y, bounds.w, TAG_HEIGHT, TAG_HEIGHT / 2)
    ctx.stroke()
    if (showText) {
      pill(
        ctx,
        clearLabel(entry),
        right,
        y,
        clearFill(ctx, entry, right - 44, y, 44),
        'right',
      )
    } else {
      ctx.fillStyle = clearFill(ctx, entry, right - TAG_HEIGHT, y, TAG_HEIGHT)
      ctx.beginPath()
      ctx.roundRect(bounds.x, y, TAG_HEIGHT, TAG_HEIGHT, TAG_HEIGHT / 2)
      ctx.fill()
    }
    return { bounds, shape: { kind: 'tag', ...bounds }, text: null }
  }

  const size = ICON_SIZES[options.cardStyle]
  const icon = entry.chart.difficulty === 'append' ? 'star' : 'diamond'
  const iconY = y + TAG_HEIGHT / 2 - size / 2
  drawClearIcon(ctx, entry.clear, icon, right - size, iconY, size)
  const shape = { kind: 'icon', icon, x: right - size, y: iconY, size } as const
  if (!showText) return { bounds, shape, text: null }
  const textRight = right - size - ICON_GAP
  const textWidth = badgeTextWidth(ctx, entry)
  const textY = y + TAG_HEIGHT / 2 + 1
  ctx.save()
  ctx.font = font(800, 17)
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = compact ? 5 : 4
  ctx.strokeStyle = compact ? OUTLINE : TEXT_OUTLINE
  ctx.strokeText(clearLabel(entry), textRight, textY)
  ctx.fillStyle = clearFill(ctx, entry, textRight - textWidth, y, textWidth)
  ctx.fillText(clearLabel(entry), textRight, textY)
  ctx.restore()
  return {
    bounds,
    shape,
    text: { right: textRight, y: textY, width: textWidth },
  }
}

function difficultyPill(
  { ctx, options }: CardContext,
  { chart }: B30Entry,
  x: number,
  y: number,
  align: 'left' | 'right',
): number {
  const [from, to] = DIFFICULTY_COLORS[chart.difficulty]
  const fill =
    from === to ? from : gradient(ctx, x - 90, y, 180, 26, [from, to])
  return pill(
    ctx,
    levelLabel(chart, options.difficultyText === 'short'),
    x,
    y,
    fill,
    align,
  )
}

function drawJacket(
  { ctx, palette, images }: CardContext,
  entry: B30Entry,
  x: number,
  y: number,
  size: number,
  radius: number,
): void {
  const url = entry.chart.jacket_url
  const jacket = url ? images.get(url) : undefined
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, radius)
  ctx.clip()
  if (jacket) {
    ctx.drawImage(jacket, x, y, size, size)
  } else {
    ctx.fillStyle = palette.placeholder
    ctx.fillRect(x, y, size, size)
    ctx.fillStyle = palette.muted
    ctx.font = font(700, size * 0.4)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('♪', x + size / 2, y + size / 2)
  }
  ctx.restore()
}

function strokeClear(
  ctx: CanvasRenderingContext2D,
  { clear }: B30Entry,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  width: number,
): void {
  ctx.lineWidth = clear === 'ap' ? width + 1 : width
  ctx.strokeStyle =
    clear === 'ap' ? gradient(ctx, x, y, w, h, AP_COLORS) : FC_COLOR
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.stroke()
}

type Medals = readonly (readonly [string, string])[]

const MEDALS_ON_DARK: Medals = [
  ['#ffe27a', '#d99a1c'],
  ['#ffffff', '#a9b3c4'],
  ['#f6b27e', '#b0602b'],
]
const MEDALS_ON_LIGHT: Medals = [
  ['#e0a100', '#9a6a00'],
  ['#9aa3b1', '#59616f'],
  ['#cf8040', '#8a4a1c'],
]

function rankFill(
  { ctx, options }: CardContext,
  rank: number,
  top: number,
  height: number,
): CanvasGradient | null {
  const onLight = options.theme === 'light' && options.cardStyle === 'detailed'
  const medal = (onLight ? MEDALS_ON_LIGHT : MEDALS_ON_DARK)[rank - 1]
  if (!medal || !options.medalRanks) return null
  const g = ctx.createLinearGradient(0, top, 0, top + height)
  g.addColorStop(0, medal[0])
  g.addColorStop(1, medal[1])
  return g
}

function drawDetailedCard(
  card: CardContext,
  entry: B30Entry,
  x: number,
  y: number,
): BadgeLayout | null {
  const { ctx, palette, options, titleLanguage } = card
  const { w, h } = CARD_SIZES.detailed
  const { chart, clear, rating, rank } = entry
  const jacket = DETAILED_JACKET

  ctx.fillStyle = palette.card
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 18)
  drawFrost(ctx, card.frost)
  ctx.fill()
  strokeClear(ctx, entry, x, y, w, h, 18, 2)
  drawJacket(card, entry, x + 12, y + 12, jacket, 12)

  const tx = x + 12 + jacket + 16
  const right = x + w - 14
  const titleWidth = right - tx

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  if (options.show.rank) {
    ctx.fillStyle = rankFill(card, rank, y + 16, 18) ?? palette.muted
    ctx.font = font(rank <= 3 && options.medalRanks ? 800 : 700, 17)
    ctx.fillText(`#${rank}`, tx, y + 31)
  }
  const besideBadge =
    !options.show.rank && options.show.clearBadge
      ? titleWidth - clearBadgeWidth(card, entry) - 10
      : titleWidth
  const badge = options.show.clearBadge
    ? drawClearBadge(card, entry, right, y + 12)
    : null

  const title = chartTitle(chart, titleLanguage)
  ctx.fillStyle = palette.text
  ctx.font = font(700, 20, scriptOf(title))
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const titleTop = options.show.rank ? 58 : 36
  wrapText(ctx, title, [besideBadge, titleWidth]).forEach((line, n) => {
    ctx.fillText(line, tx, y + titleTop + n * 23)
  })

  const pillY = y + h - 38
  const pillWidth = options.show.difficulty
    ? difficultyPill(card, entry, tx, pillY, 'left') + 8
    : 0
  if (entry.custom) {
    customTag(
      ctx,
      tx + pillWidth,
      pillY + 13,
      'left',
      18,
      palette.text,
      palette.background[0],
    )
  }

  ctx.fillStyle = palette.text
  ctx.font = font(800, 24)
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(rating.toFixed(1), right, pillY + 14)
  if (clear === 'fc' && options.show.baseConstant) {
    const ratingWidth = ctx.measureText(rating.toFixed(1)).width
    ctx.fillStyle = palette.muted
    ctx.font = font(600, 15)
    ctx.fillText(
      `(${chart.constant.toFixed(1)})`,
      right - ratingWidth - 8,
      pillY + 15,
    )
  }
  return badge
}

function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  outline: number,
): void {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineWidth = outline
  ctx.strokeStyle = OUTLINE
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
  ctx.restore()
}

function drawCompactCard(
  card: CardContext,
  entry: B30Entry,
  x: number,
  y: number,
): BadgeLayout | null {
  const { ctx, options } = card
  const { w, h } = CARD_SIZES.compact
  const { chart, clear, rating, rank } = entry

  drawJacket(card, entry, x, y, w, 16)

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 16)
  ctx.clip()
  const shade = ctx.createLinearGradient(x, y + h - 78, x, y + h)
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)')
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.82)')
  ctx.fillStyle = shade
  ctx.fillRect(x, y + h - 78, w, 78)
  ctx.restore()

  strokeClear(ctx, entry, x, y, w, h, 16, 3)

  if (options.show.rank) {
    ctx.font = font(700, 15)
    const label = `#${rank}`
    const labelWidth = ctx.measureText(label).width + 16
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)'
    ctx.beginPath()
    ctx.roundRect(x + 10, y + 10, labelWidth, 26, 13)
    ctx.fill()
    ctx.fillStyle = rankFill(card, rank, y + 15, 17) ?? '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x + 10 + labelWidth / 2, y + 23.5)
  }
  const badge = options.show.clearBadge
    ? drawClearBadge(card, entry, x + w - 10, y + 10)
    : null

  ctx.font = font(800, 26)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  outlinedText(ctx, rating.toFixed(1), x + 12, y + h - 14, '#ffffff', 6)
  if (clear === 'fc' && options.show.baseConstant) {
    ctx.font = font(700, 15)
    outlinedText(
      ctx,
      `(${chart.constant.toFixed(1)})`,
      x + 12,
      y + h - 44,
      'rgba(255, 255, 255, 0.9)',
      5,
    )
  }
  if (options.show.difficulty) {
    difficultyPill(card, entry, x + w - 10, y + h - 40, 'right')
  }
  if (entry.custom) {
    customTag(
      ctx,
      x + w - 10,
      options.show.difficulty ? y + h - 54 : y + h - 27,
      'right',
      18,
      'rgba(0, 0, 0, 0.82)',
      '#ffffff',
    )
  }
  return badge
}

function drawEmptyCard(
  { ctx, palette }: CardContext,
  index: number,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.setLineDash([8, 8])
  ctx.strokeStyle = palette.border
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 18)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = palette.muted
  ctx.font = font(700, 22)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`#${index + 1}`, x + w / 2, y + h / 2)
}

const haloFor = (
  palette: Palette,
  background: BackgroundOptions,
): string | null => (background.kind === 'theme' ? null : palette.halo)

function haloText(
  ctx: CanvasRenderingContext2D,
  halo: string | null,
  text: string,
  x: number,
  y: number,
  lineWidth: number,
): void {
  if (!halo) {
    ctx.fillText(text, x, y)
    return
  }
  ctx.save()
  ctx.strokeStyle = halo
  ctx.lineWidth = lineWidth
  ctx.lineJoin = 'round'
  ctx.strokeText(text, x, y)
  ctx.restore()
  ctx.fillText(text, x, y)
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  { b30, options }: DrawOptions,
  width: number,
): RatingLayout {
  const gameTitle = GAME_TITLES[options.gameTitle]
  const titleWidth = width - PAD * 2 - RATING_BLOCK
  const halo = haloFor(palette, options.background)
  const headline = PAD + 92
  const ratingSize = 76

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const gameScript = scriptOf(gameTitle)
  ctx.fillStyle = palette.muted
  ctx.font = font(700, 24, gameScript)
  ctx.letterSpacing = gameScript === 'latin' ? '4px' : '1px'
  const [label] = wrapText(ctx, gameTitle, [titleWidth])
  haloText(ctx, halo, label, PAD, PAD + 24, 6)
  ctx.letterSpacing = '0px'
  ctx.fillStyle = palette.text
  ctx.font = font(800, 68)
  haloText(ctx, halo, `BEST ${b30.size}`, PAD, headline, 8)

  ctx.textAlign = 'right'
  ctx.fillStyle = palette.muted
  ctx.font = font(700, 24)
  ctx.letterSpacing = '4px'
  haloText(ctx, halo, 'RATING', width - PAD - 4, PAD + 24, 6)
  const labelWidth = ctx.measureText('RATING').width
  ctx.letterSpacing = '0px'
  if (b30.custom) {
    customTag(
      ctx,
      width - PAD - 4 - labelWidth - 10,
      PAD + 15,
      'right',
      22,
      palette.text,
      palette.background[0],
    )
  }
  ctx.font = font(800, ratingSize)
  ctx.fillStyle = gradient(ctx, width - PAD - 260, PAD + 20, 260, 80, AP_COLORS)
  const text = b30.rating.toFixed(2)
  haloText(ctx, halo, text, width - PAD, headline, 8)
  return {
    text,
    size: ratingSize,
    right: width - PAD,
    baseline: headline,
    width: ctx.measureText(text).width,
  }
}

export function drawB30(
  canvas: HTMLCanvasElement,
  draw: DrawOptions,
  scale = SCALE,
): ImageLayout | null {
  const { b30, images, options, titleLanguage, profile } = draw
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const palette = PALETTES[options.theme]
  const { w: cardW, h: cardH } = CARD_SIZES[options.cardStyle]
  const { columns } = resolveGrid(options)
  const rows = Math.ceil(b30.size / columns)
  const gridWidth = columns * cardW + (columns - 1) * GAP
  const gridHeight = rows * cardH + (rows - 1) * GAP
  const column = profile ? PROFILE_COLUMN + PROFILE_GAP : 0
  const width = Math.max(gridWidth + PAD * 2 + column, MIN_WIDTH)
  const gridArea = profile?.side === 'left' ? PAD + column : PAD
  const gridLeft = gridArea + (width - PAD * 2 - column - gridWidth) / 2
  const top = PAD + 120

  const block = profile ? measureProfile(ctx, profile) : null
  const blockHeight = block?.height ?? 0
  const area = Math.max(gridHeight, blockHeight)
  const gridTop = top + (area - gridHeight) / 2
  const height = top + area + FOOTER

  prepareCanvas(canvas, ctx, width, height, scale)
  drawBackground(
    ctx,
    width,
    height,
    palette,
    options.background,
    draw.backgroundImage,
  )
  const frost =
    options.background.kind === 'image' &&
    draw.backgroundImage &&
    (options.cardStyle === 'detailed' || (block?.commentHeight ?? 0) > 0)
      ? frostLayer(ctx)
      : null
  const rating = drawHeader(ctx, palette, draw, width)
  if (profile && block) {
    const columnLeft =
      profile.side === 'left' ? PAD : width - PAD - PROFILE_COLUMN
    drawProfileBlock(
      ctx,
      palette,
      frost,
      block,
      columnLeft + (PROFILE_COLUMN - block.width) / 2,
      top + (area - blockHeight) / 2,
    )
  }

  const card: CardContext = {
    ctx,
    palette,
    frost,
    images,
    options,
    titleLanguage,
  }
  const compact = options.cardStyle === 'compact'
  const cards: CardLayout[] = []
  for (let i = 0; i < b30.size; i++) {
    const column = i % columns
    const row = Math.floor(i / columns)
    const x = gridLeft + column * (cardW + GAP)
    const y = gridTop + row * (cardH + GAP)
    const entry = b30.entries[i]
    if (!entry) {
      drawEmptyCard(card, i, x, y, cardW, cardH)
      continue
    }
    const badge = compact
      ? drawCompactCard(card, entry, x, y)
      : drawDetailedCard(card, entry, x, y)
    cards.push({
      entry,
      x,
      y,
      w: cardW,
      h: cardH,
      column,
      row,
      radius: compact ? 16 : 18,
      border: (compact ? 3 : 2) + (entry.clear === 'ap' ? 1 : 0),
      badge,
    })
  }

  drawFooter(
    ctx,
    palette,
    options.background,
    options.dateFormat,
    width,
    height,
  )
  return { scale, width, height, columns, rows, cards, rating }
}

export function drawProfile(
  canvas: HTMLCanvasElement,
  draw: ProfileImageOptions,
  scale = SCALE,
): DrawnImage | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const palette = PALETTES[draw.theme]
  const block = measureProfile(ctx, draw.profile)
  const width =
    Math.max(block.width, footerWidth(ctx, draw.dateFormat)) + PAD * 2
  const height = PAD + block.height + FOOTER

  prepareCanvas(canvas, ctx, width, height, scale)
  drawBackground(
    ctx,
    width,
    height,
    palette,
    draw.background,
    draw.backgroundImage,
  )
  const frost =
    draw.background.kind === 'image' &&
    draw.backgroundImage &&
    block.commentHeight > 0
      ? frostLayer(ctx)
      : null
  drawProfileBlock(ctx, palette, frost, block, (width - block.width) / 2, PAD)
  drawFooter(ctx, palette, draw.background, draw.dateFormat, width, height)
  return { scale, width, height }
}
