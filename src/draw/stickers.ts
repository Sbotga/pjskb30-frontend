import { type Sticker, sourceKey } from '@/stores/stickers'

export function drawStickers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  stickers: readonly Sticker[],
  images: ReadonlyMap<string, HTMLImageElement>,
): void {
  for (const sticker of stickers) {
    const img = images.get(sourceKey(sticker.source))
    if (!img) continue
    const w = sticker.width * width
    const h = w * sticker.aspect
    ctx.save()
    ctx.translate(sticker.x * width, sticker.y * height)
    ctx.rotate((sticker.rotation * Math.PI) / 180)
    ctx.drawImage(img, -w / 2, -h / 2, w, h)
    ctx.restore()
  }
}
