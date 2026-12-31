// What both dithered pictures (3D models and logos) take from the page: its colours, the size of
// one dot, and the Bayer pattern. No three.js here, so logos never pull it in.

export type RGB = [number, number, number]
export type DitherTheme = { bg: RGB; ink: RGB; sun: RGB; cell: number; dark: boolean }

let probe: CanvasRenderingContext2D | null = null

// Resolve any CSS colour (oklch included) to sRGB bytes.
function cssRgb(value: string): RGB {
  if (!probe) {
    const c = document.createElement("canvas")
    c.width = c.height = 1
    probe = c.getContext("2d", { willReadFrequently: true })!
  }
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = value
  probe.fillRect(0, 0, 1, 1)
  const d = probe.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

export function readTheme(): DitherTheme {
  const css = getComputedStyle(document.documentElement)
  const get = (name: string) => css.getPropertyValue(name).trim()
  const bg = cssRgb(get("--background"))
  return {
    bg,
    ink: cssRgb(get("--foreground")),
    sun: cssRgb(get("--sun")),
    cell: parseFloat(get("--dither-cell")) || 2,
    dark: 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2] < 128,
  }
}

// Call back after the theme changes (the class on <html>, or the system scheme).
export function watchTheme(onChange: () => void) {
  const later = () => requestAnimationFrame(onChange)
  const mo = new MutationObserver(later)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] })
  const mq = window.matchMedia("(prefers-color-scheme: dark)")
  mq.addEventListener("change", later)
  return () => {
    mo.disconnect()
    mq.removeEventListener("change", later)
  }
}

// 8x8 ordered dither threshold in 0..1 (the same matrix as the mountain's shader).
export function bayer8(x: number, y: number) {
  const b2 = (a: number, b: number) => {
    const v = a * 0.5 + b * b * 0.75
    return v - Math.floor(v)
  }
  const at = (s: number) => b2(Math.floor(x * s), Math.floor(y * s))
  return (at(0.25) * 0.25 + at(0.5)) * 0.25 + at(1) + 1 / 128
}
