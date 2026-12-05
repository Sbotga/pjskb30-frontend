declare module 'gifenc' {
  export type Palette = number[][]
  type Format = 'rgb565' | 'rgb444' | 'rgba4444'

  export interface WriteFrameOptions {
    palette?: Palette
    delay?: number
    transparent?: boolean
    transparentIndex?: number
    repeat?: number
    dispose?: number
  }

  export interface Encoder {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options?: WriteFrameOptions,
    ): void
    finish(): void
    bytes(): Uint8Array
  }

  export function GIFEncoder(): Encoder
  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: { format?: Format },
  ): Palette
  export function nearestColorIndex(
    palette: Palette,
    pixel: readonly number[],
  ): number
}
