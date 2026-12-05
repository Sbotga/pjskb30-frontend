export type Script = 'latin' | 'ja' | 'zh-Hans' | 'ko'

const SYSTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

export const FONT_STACKS: Record<Script, string> = {
  latin: `"Noto Sans", "Noto Sans JP Fallback", "Noto Sans CJK SC Fallback", ${SYSTEM}`,
  ja: `"Noto Sans JP", "Noto Sans CJK SC Fallback", ${SYSTEM}`,
  'zh-Hans': `"Noto Sans CJK SC", ${SYSTEM}`,
  ko: `"Noto Sans KR", "Noto Sans JP Fallback", "Noto Sans CJK SC Fallback", ${SYSTEM}`,
}

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/
const KANA = /[぀-ヿㇰ-ㇿｦ-ﾟ]/
const HAN = /[㐀-鿿豈-﫿\u{20000}-\u{3134f}]/gu

let japaneseHan: Set<string> | null = null

// every han character shift_jis can encode so anything outside it is chinese only
function japaneseHanSet(): Set<string> {
  if (japaneseHan) return japaneseHan
  const bytes: number[] = []
  for (let lead = 0x81; lead <= 0xfc; lead++) {
    if (lead > 0x9f && lead < 0xe0) continue
    for (let trail = 0x40; trail <= 0xfc; trail++) {
      if (trail !== 0x7f) bytes.push(lead, trail)
    }
  }
  const text = new TextDecoder('shift_jis').decode(new Uint8Array(bytes))
  japaneseHan = new Set(text.match(HAN))
  return japaneseHan
}

const scripts = new Map<string, Script>()

export function scriptOf(text: string): Script {
  const known = scripts.get(text)
  if (known) return known
  let script: Script = 'latin'
  if (HANGUL.test(text)) script = 'ko'
  else if (KANA.test(text)) script = 'ja'
  else {
    const han = text.match(HAN)
    if (han) {
      const japanese = japaneseHanSet()
      script = han.every((c) => japanese.has(c)) ? 'ja' : 'zh-Hans'
    }
  }
  scripts.set(text, script)
  return script
}

export const htmlLang = (text: string): string => {
  const script = scriptOf(text)
  return script === 'latin' ? 'en' : script
}
