"use client"

// A logo drawn with the same dots and colours as the rest of the dithered pictures, on a 2D
// canvas. A light follows the pointer across it. Fills its parent.
//
// tone says what the source image is:
//   "mark"  a mark on a flat or transparent background. The background is dropped and the mark is
//           inked in both themes, whatever colour it was.
//   "keep"  a multi-colour crest or emblem. The background is dropped, its light and dark parts stay
//           light and dark, with a line round its shapes.
//   "art"   a picture or photo: the whole thing, filling the tile, light parts light in both themes.
// scale sizes it (1 = the default fit); focus is the point of an "art" picture kept in view.
// folds, for a "keep" emblem made of flat faces: spreads their tones apart and scores the edges
// where two faces meet, so it reads as a solid.

import { useEffect, useRef, useState } from "react"
import { bayer8, readTheme, watchTheme, type DitherTheme } from "@/lib/dither/theme"

export type LogoTone = "mark" | "keep" | "art"
export type LogoLook = { tone?: LogoTone; scale?: number; focus?: [number, number]; folds?: boolean }

// how the site's own images should be read; a prop wins over this
const PRESETS: Record<string, LogoLook> = {
  "/icons/icon_mh.png": { tone: "mark" },
  "/icons/icon_wato.jpeg": { tone: "mark" },
  "/icons/icon_rb.webp": { tone: "mark" },
  "/icons/icon_uw.png": { tone: "keep", scale: 1.3 },
  "/icons/icon_uw_crest.png": { tone: "keep", scale: 1.3 },
  "/icons/icon_hc.png": { tone: "keep" },
  "/icons/logo_ht6.svg": { tone: "keep", scale: 1.35, folds: true },
  "/experience/altura-robotics.jpg": { tone: "art", focus: [0.5, 0.62] },
}

type Grid = {
  cols: number
  rows: number
  cover: Float32Array // how much of each dot is picture, 0..1
  lum: Float32Array // its brightness, 0..1
  line: Uint8Array // 1 on the outline of a mark, 2 on a fold inside it
}

// Cut out a region and bring it to w x h, by halves first, so a very large source averages cleanly.
function shrink(img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, w: number, h: number) {
  let c = document.createElement("canvas")
  c.width = Math.max(w, Math.round(sw))
  c.height = Math.max(h, Math.round(sh))
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height)
  while (c.width > w * 2 || c.height > h * 2) {
    const n = document.createElement("canvas")
    n.width = Math.max(w, c.width >> 1)
    n.height = Math.max(h, c.height >> 1)
    n.getContext("2d")!.drawImage(c, 0, 0, n.width, n.height)
    c = n
  }
  const out = document.createElement("canvas")
  out.width = w
  out.height = h
  out.getContext("2d", { willReadFrequently: true })!.drawImage(c, 0, 0, w, h)
  return out
}

type Source = { img: HTMLImageElement; box: [number, number, number, number]; bg: [number, number, number, number] }

// Find the background colour (from the border) and the box the mark sits in.
function inspect(img: HTMLImageElement, tone: LogoTone): Source {
  const W = img.naturalWidth
  const H = img.naturalHeight
  if (tone === "art") return { img, box: [0, 0, W, H], bg: [0, 0, 0, 0] }
  const k = Math.min(1, 256 / Math.max(W, H))
  const w = Math.max(1, Math.round(W * k))
  const h = Math.max(1, Math.round(H * k))
  const d = shrink(img, 0, 0, W, H, w, h).getContext("2d")!.getImageData(0, 0, w, h).data
  const border: number[] = []
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1)
  const median = (c: number) => border.map((i) => d[i * 4 + c]).sort((a, b) => a - b)[border.length >> 1]
  // A tightly cropped cutout can touch most of its border, so the median there may be the mark itself.
  // If a good part of the image is see-through, that is the background.
  let clear = 0
  for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++
  const bg: Source["bg"] = clear > w * h * 0.12 ? [0, 0, 0, 0] : [median(0), median(1), median(2), median(3)]
  let x0 = w
  let y0 = h
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (amount(d, (y * w + x) * 4, bg) < 0.3) continue
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x + 1)
      y1 = Math.max(y1, y + 1)
    }
  const box: Source["box"] = x1 > x0 ? [x0 / k, y0 / k, (x1 - x0) / k, (y1 - y0) / k] : [0, 0, W, H]
  return { img, box, bg }
}

// How much a pixel stands out from the background, 0..1.
function amount(d: Uint8ClampedArray, i: number, bg: Source["bg"]) {
  const alpha = d[i + 3] / 255
  if (bg[3] < 128) return alpha // transparent background
  const dist = Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2])
  return alpha * Math.min(1, Math.max(0, (dist - 30) / 90))
}

function sample({ img, box, bg }: Source, tone: LogoTone, look: LogoLook, cols: number, rows: number): Grid {
  const scale = look.scale ?? 1
  const c = document.createElement("canvas")
  c.width = cols
  c.height = rows
  const x = c.getContext("2d", { willReadFrequently: true })!
  const [bx, by, bw, bh] = box
  if (tone === "art") {
    const k = Math.max(cols / bw, rows / bh) * scale
    const [fx, fy] = look.focus ?? [0.5, 0.5]
    const sw = Math.min(bw, cols / k)
    const sh = Math.min(bh, rows / k)
    const sx = Math.min(bw - sw, Math.max(0, fx * bw - sw / 2))
    const sy = Math.min(bh - sh, Math.max(0, fy * bh - sh / 2))
    const w = Math.round(sw * k)
    const h = Math.round(sh * k)
    x.drawImage(shrink(img, sx, sy, sw, sh, w, h), Math.round((cols - w) / 2), Math.round((rows - h) / 2), w, h)
  } else {
    const k = Math.min((cols * 0.72) / bw, (rows * 0.66) / bh) * scale
    const w = Math.max(1, Math.round(bw * k))
    const h = Math.max(1, Math.round(bh * k))
    x.drawImage(shrink(img, bx, by, bw, bh, w, h), Math.round((cols - w) / 2), Math.round((rows - h) / 2), w, h)
  }

  const d = x.getImageData(0, 0, cols, rows).data
  const n = cols * rows
  const cover = new Float32Array(n)
  const lum = new Float32Array(n)
  const line = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const j = i * 4
    cover[i] = tone === "art" ? d[j + 3] / 255 : amount(d, j, bg)
    lum[i] = (0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2]) / 255
  }

  if (tone === "keep" && look.folds) {
    // one line of dots along each fold: where the brightness steps hardest
    const step = (i: number, by: number) => (cover[i - by] > 0.9 && cover[i + by] > 0.9 ? Math.abs(lum[i + by] - lum[i - by]) : 0)
    for (let y = 2; y < rows - 2; y++)
      for (let cx = 2; cx < cols - 2; cx++) {
        const i = y * cols + cx
        const across = step(i, 1)
        const down = step(i, cols)
        const by = across > down ? 1 : cols
        const here = Math.max(across, down)
        if (here > 0.09 && here >= step(i - by, by) && here > step(i + by, by)) line[i] = 2
      }
  }

  if (tone === "keep") {
    const [mid, gain] = look.folds ? [0.6, 1.8] : [0.5, 1.35]
    for (let i = 0; i < n; i++) lum[i] = Math.min(1, Math.max(0, (lum[i] - mid) * gain + mid))
  }

  if (tone === "art") {
    // stretch the picture's own range to black..white
    const sorted = Array.from(lum.filter((_, i) => cover[i] > 0.5)).sort((a, b) => a - b)
    const lo = sorted[Math.floor(sorted.length * 0.03)] ?? 0
    const hi = sorted[Math.floor(sorted.length * 0.97)] ?? 1
    for (let i = 0; i < n; i++) lum[i] = Math.pow(Math.min(1, Math.max(0, (lum[i] - lo) / Math.max(0.15, hi - lo))), 1.25)
  }

  if (tone === "art") {
    // sharpen, so edges survive being turned into dots
    const soft = lum.slice()
    for (let y = 1; y < rows - 1; y++)
      for (let cx = 1; cx < cols - 1; cx++) {
        const i = y * cols + cx
        const mean = (soft[i - 1] + soft[i + 1] + soft[i - cols] + soft[i + cols]) / 4
        lum[i] = Math.min(1, Math.max(0, soft[i] + (soft[i] - mean) * 0.9))
      }
  } else {
    // the outline of the mark
    for (let y = 0; y < rows; y++)
      for (let cx = 0; cx < cols; cx++) {
        const i = y * cols + cx
        if (cover[i] < 0.5) continue
        const around = [cx > 0 ? i - 1 : i, cx < cols - 1 ? i + 1 : i, y > 0 ? i - cols : i, y < rows - 1 ? i + cols : i]
        if (around.some((j) => cover[j] < 0.5)) line[i] = 1
      }
  }
  return { cols, rows, cover, lum, line }
}

// lx, ly: where the light is, 0..1 across the tile
function paint(ctx: CanvasRenderingContext2D, g: Grid, tone: LogoTone, theme: DitherTheme, lx: number, ly: number) {
  const { cols, rows, cover, lum, line } = g
  const out = ctx.createImageData(cols, rows)
  const px = out.data
  const reach = Math.max(cols, rows) * 0.62
  // the mark casts a short shadow away from the light
  const dx = Math.round((0.5 - lx) * 8)
  const dy = Math.round((0.5 - ly) * 8)
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x
      const lit = Math.max(0, 1 - Math.hypot(x - lx * cols, y - ly * rows) / reach)
      const b = bayer8(x, y)
      let col = theme.bg
      if (cover[i] >= 0.5) {
        let dens: number
        if (tone === "mark") dens = 0.62 + 0.38 * lit
        else {
          const l = Math.min(1, lum[i] * (0.75 + 0.45 * lit))
          dens = theme.dark ? 0.04 + Math.pow(l, 1.5) * 0.9 : Math.pow(1 - l, 1.4) * 0.9
        }
        const warm = Math.max(0, lit - 0.35) * (tone === "art" ? 0.5 * lum[i] : 1.1)
        const sunny = bayer8(x + 3, y + 5) < warm
        if (b < dens) col = sunny && (theme.dark || tone === "mark") ? theme.sun : theme.ink
        else if (sunny && !theme.dark) col = theme.sun
        if (line[i] === 1) col = theme.ink
        else if (line[i] === 2) col = theme.dark ? theme.bg : theme.ink
      } else if (tone !== "art") {
        const sx = x - dx
        const sy = y - dy
        if (sx >= 0 && sy >= 0 && sx < cols && sy < rows && cover[sy * cols + sx] >= 0.5 && b < 0.3) col = theme.ink
      }
      px[i * 4] = col[0]
      px[i * 4 + 1] = col[1]
      px[i * 4 + 2] = col[2]
      px[i * 4 + 3] = 255
    }
  ctx.putImageData(out, 0, 0)
}

const REST: [number, number] = [0.25, 0.2]

export function DitherLogo({ src, label, className = "", tone, scale, focus, folds }: { src: string; label: string; className?: string } & LogoLook) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const fx = focus?.[0]
  const fy = focus?.[1]

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!host || !canvas || !ctx) return
    setFailed(false)
    const preset = PRESETS[src] ?? {}
    const look: LogoLook = { tone: tone ?? preset.tone ?? "mark", scale: scale ?? preset.scale, folds: folds ?? preset.folds, focus: fx !== undefined && fy !== undefined ? [fx, fy] : preset.focus }
    const mode = look.tone!
    const still = window.matchMedia("(prefers-reduced-motion: reduce)")
    let theme = readTheme()
    let source: Source | null = null
    let grid: Grid | null = null
    let raf = 0
    const at: [number, number] = [...REST]
    const to: [number, number] = [...REST]

    const draw = () => grid && paint(ctx, grid, mode, theme, at[0], at[1])
    const fit = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (!source || !w || !h) return
      const cell = theme.cell
      const cols = Math.ceil(w / cell)
      const rows = Math.ceil(h / cell)
      canvas.width = cols
      canvas.height = rows
      canvas.style.width = `${cols * cell}px`
      canvas.style.height = `${rows * cell}px`
      canvas.style.left = `${Math.floor((w - cols * cell) / 2)}px`
      canvas.style.top = `${Math.floor((h - rows * cell) / 2)}px`
      grid = sample(source, mode, look, cols, rows)
      draw()
    }
    // ease the light toward its goal, then stop
    const step = () => {
      at[0] += (to[0] - at[0]) * 0.18
      at[1] += (to[1] - at[1]) * 0.18
      draw()
      raf = Math.hypot(to[0] - at[0], to[1] - at[1]) > 0.004 ? requestAnimationFrame(step) : 0
    }
    const aim = (x: number, y: number) => {
      if (still.matches) return
      to[0] = x
      to[1] = y
      if (!raf) raf = requestAnimationFrame(step)
    }
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect()
      aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
    }
    const leave = () => aim(...REST)

    const img = new Image()
    let alive = true
    img.onload = () => {
      if (!alive) return
      source = inspect(img, mode)
      fit()
    }
    img.onerror = () => alive && setFailed(true)
    img.src = src

    const ro = new ResizeObserver(fit)
    ro.observe(host)
    const stopWatching = watchTheme(() => {
      theme = readTheme()
      fit()
    })
    host.addEventListener("pointermove", move)
    host.addEventListener("pointerleave", leave)
    host.addEventListener("pointercancel", leave)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      stopWatching()
      host.removeEventListener("pointermove", move)
      host.removeEventListener("pointerleave", leave)
      host.removeEventListener("pointercancel", leave)
    }
  }, [src, tone, scale, fx, fy, folds])

  return (
    <div ref={hostRef} role="img" aria-label={label} className={`relative size-full overflow-hidden bg-background ${className}`}>
      <canvas ref={canvasRef} aria-hidden="true" className={`absolute max-w-none ${failed ? "hidden" : ""}`} style={{ imageRendering: "pixelated" }} />
      {failed && <span className="absolute inset-0 flex items-center justify-center text-center text-caption text-muted-foreground">{label}</span>}
    </div>
  )
}
