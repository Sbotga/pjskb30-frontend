import { GIFEncoder, nearestColorIndex, type Palette, quantize } from 'gifenc'

export type GifWorkerMessage =
  | {
      type: 'frame'
      width: number
      height: number
      delay: number
      rgba: ArrayBuffer
    }
  | { type: 'finish' }

export type GifWorkerReply =
  | { type: 'ack' }
  | { type: 'done'; bytes: Uint8Array<ArrayBuffer> }

interface WorkerScope {
  onmessage: ((event: MessageEvent<GifWorkerMessage>) => void) | null
  postMessage(message: GifWorkerReply, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
const TRANSPARENT = 255
const LOOKUP_BITS = 6
const DRIFT = 6
const encoder = GIFEncoder()
const lookup = new Int16Array(1 << (LOOKUP_BITS * 3))
let shown: Uint8Array | null = null

const clampByte = (value: number): number => Math.min(Math.max(value, 0), 255)

function padded(palette: Palette): Palette {
  const table = [...palette]
  while (table.length <= TRANSPARENT) table.push([0, 0, 0])
  return table
}

function gather(rgba: Uint8Array, mask: Uint8Array, count: number): Uint8Array {
  const out = new Uint8Array(count * 4)
  let o = 0
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    out[o] = rgba[i * 4]
    out[o + 1] = rgba[i * 4 + 1]
    out[o + 2] = rgba[i * 4 + 2]
    out[o + 3] = 255
    o += 4
  }
  return out
}

// serpentine floyd-steinberg over the masked pixels and the rest go transparent
function dither(
  rgba: Uint8Array,
  width: number,
  height: number,
  palette: Palette,
  mask: Uint8Array | null,
): Uint8Array {
  const index = new Uint8Array(width * height).fill(TRANSPARENT)
  const shift = 8 - LOOKUP_BITS
  lookup.fill(-1)
  let current = new Float32Array((width + 2) * 3)
  let next = new Float32Array((width + 2) * 3)

  for (let y = 0; y < height; y++) {
    const reverse = (y & 1) === 1
    const dir = reverse ? -1 : 1
    for (let step = 0; step < width; step++) {
      const x = reverse ? width - 1 - step : step
      const i = y * width + x
      if (mask && !mask[i]) continue
      const e = (x + 1) * 3
      const r = clampByte(rgba[i * 4] + current[e])
      const g = clampByte(rgba[i * 4 + 1] + current[e + 1])
      const b = clampByte(rgba[i * 4 + 2] + current[e + 2])
      const key =
        ((r >> shift) << (LOOKUP_BITS * 2)) |
        ((g >> shift) << LOOKUP_BITS) |
        (b >> shift)
      let color = lookup[key]
      if (color < 0) {
        color = nearestColorIndex(palette, [r, g, b])
        lookup[key] = color
      }
      index[i] = color
      const [pr, pg, pb] = palette[color]
      const errors = [r - pr, g - pg, b - pb]
      const ahead = e + dir * 3
      const behind = e - dir * 3
      for (let c = 0; c < 3; c++) {
        const err = errors[c]
        current[ahead + c] += (err * 7) / 16
        next[behind + c] += (err * 3) / 16
        next[e + c] += (err * 5) / 16
        next[ahead + c] += err / 16
      }
    }
    const done = current
    current = next
    next = done
    next.fill(0)
  }
  return index
}

function writeFirst(
  rgba: Uint8Array,
  width: number,
  height: number,
  delay: number,
) {
  const palette = quantize(rgba, 256)
  encoder.writeFrame(
    dither(rgba, width, height, palette, null),
    width,
    height,
    {
      palette,
      delay,
    },
  )
}

// pixels only redraw once they drift past DRIFT so slow fades don't re-dither every frame
function writeChanges(
  rgba: Uint8Array,
  last: Uint8Array,
  width: number,
  height: number,
  delay: number,
) {
  const mask = new Uint8Array(width * height)
  let count = 0
  for (let i = 0; i < mask.length; i++) {
    const o = i * 4
    const drift =
      Math.abs(rgba[o] - last[o]) +
      Math.abs(rgba[o + 1] - last[o + 1]) +
      Math.abs(rgba[o + 2] - last[o + 2])
    if (drift > DRIFT) {
      mask[i] = 1
      count++
      last[o] = rgba[o]
      last[o + 1] = rgba[o + 1]
      last[o + 2] = rgba[o + 2]
    }
  }
  const frame = {
    delay,
    transparent: true,
    transparentIndex: TRANSPARENT,
    dispose: 1,
  }
  if (count === 0) {
    encoder.writeFrame(
      new Uint8Array(mask.length).fill(TRANSPARENT),
      width,
      height,
      frame,
    )
    return
  }
  const palette = quantize(gather(rgba, mask, count), TRANSPARENT)
  encoder.writeFrame(
    dither(rgba, width, height, palette, mask),
    width,
    height,
    {
      ...frame,
      palette: padded(palette),
    },
  )
}

scope.onmessage = ({ data }) => {
  if (data.type === 'finish') {
    encoder.finish()
    const bytes = encoder.bytes() as Uint8Array<ArrayBuffer>
    scope.postMessage({ type: 'done', bytes }, [bytes.buffer])
    return
  }

  const { width, height, delay } = data
  const rgba = new Uint8Array(data.rgba)
  if (shown) writeChanges(rgba, shown, width, height, delay)
  else {
    writeFirst(rgba, width, height, delay)
    shown = rgba
  }
  scope.postMessage({ type: 'ack' })
}
