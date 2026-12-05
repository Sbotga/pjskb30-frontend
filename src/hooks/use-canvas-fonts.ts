import { useEffect, useState } from 'react'

export interface FontRequest {
  font: string
  text: string
}

export function useCanvasFonts(requests: readonly FontRequest[]): number {
  const [loads, setLoads] = useState(0)

  useEffect(() => {
    let active = true
    Promise.allSettled(
      requests.map(({ font, text }) => document.fonts.load(font, text)),
    ).then(() => {
      if (active) setLoads((n) => n + 1)
    })
    return () => {
      active = false
    }
  }, [requests])

  return loads
}
