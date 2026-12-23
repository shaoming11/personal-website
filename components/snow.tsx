"use client"

// Holiday snow, after the one on claude.ai: sparse flakes fall over the page and a drift
// builds along the bottom edge of the window. Sweep the cursor through the drift to plough
// it, press and drag to roll a snowball, then pick the ball up and throw it.
// Lives in the root layout, so the drift keeps building as you move between pages.

import { useEffect, useRef, useSyncExternalStore } from "react"
import { usePathname } from "next/navigation"
import { fs } from "@/lib/utils"

// ---- on/off, remembered in this browser ----

const KEY = "snow"
const listeners = new Set<() => void>()

function isOn() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return saved === "on"
  } catch {}
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function setOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off")
  } catch {}
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

const useSnow = () => useSyncExternalStore(subscribe, isOn, () => false)

export function SnowToggle() {
  const on = useSnow()
  const label = on ? "Turn snow off" : "Turn snow on"
  return (
    <button
      type="button"
      onClick={() => setOn(!on)}
      aria-label={label}
      title={label}
      className={`flex cursor-pointer items-center self-center hover:opacity-60 ${on ? "text-foreground" : "text-muted-foreground"}`}
    >
      <svg aria-hidden="true" style={{ width: fs(17), height: fs(17) }} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} transform={`rotate(${a} 9 9)`} d="M9 9V1.5M6.9 3 9 5.1 11.1 3" />
        ))}
      </svg>
    </button>
  )
}

// ---- simulation (all lengths in CSS px, times in seconds) ----

const COL = 4 // width of one drift column
const DEPTH = 44 // how deep the undisturbed drift ends up
const FILL = 88 // time constant of the build-up: fast at first, then levelling off
const GRAVITY = 1500
const PLOUGH = 13 // cursor's reach into the drift
const BALL_MAX = 24
const FLAKES_PER_PX = 1 / 11500

type Flake = { x: number; y: number; r: number; squash: number; spin: number; rot: number; sway: number; rate: number; phase: number }
type Clump = { x: number; y: number; vx: number; vy: number; r: number; shape: number }
type Ball = { x: number; y: number; vx: number; vy: number; r: number; rot: number; shape: number; mode: "ground" | "air" | "held" }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

// Slow bumps along the drift, so it never looks like a straight bar.
const bumps = (x: number) => 1 + 0.09 * Math.sin(x / 41 + 0.8) + 0.07 * Math.sin(x / 67 + 2.4) + 0.035 * Math.sin(x / 17)

// Off-white paper: speckles that thicken into soft grey patches. Tiles in both directions.
function makePaper(dpr: number) {
  const W = 512
  const H = 128
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const g = c.getContext("2d")!
  const img = g.createImageData(W, H)
  const T = Math.PI * 2
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (x / W) * T
      const v = (y / H) * T
      const patch = Math.sin(u * 2 + Math.sin(v) * 0.9) + Math.sin(u * 5 + 1.3 + Math.sin(v + 2)) * 0.6 + Math.sin(v + u) * 0.3
      const grey = Math.random() < clamp(0.12 + patch * 0.3, 0.04, 0.8)
      const l = grey ? 221 + Math.random() * 8 : 232
      const i = (y * W + x) * 4
      img.data[i] = l
      img.data[i + 1] = l
      img.data[i + 2] = l - 1
      img.data[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  const pattern = g.createPattern(c, "repeat")!
  pattern.setTransform(new DOMMatrix().scale(1 / dpr))
  return pattern
}

// A slightly lumpy circle around (0, 0).
function lump(g: CanvasRenderingContext2D, r: number, shape: number) {
  const n = 28
  g.beginPath()
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const k = r * (1 + 0.035 * Math.sin(a * 3 + shape) + 0.025 * Math.sin(a * 5 + shape * 2.3))
    g.lineTo(Math.cos(a) * k, Math.sin(a) * k)
  }
  g.closePath()
}

function run(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!
  let W = 0
  let H = 0
  let dpr = 1
  let paper = makePaper(1)
  let snow = new Float32Array(0) // drift height per column
  let flakes: Flake[] = []
  let clumps: Clump[] = []
  let balls: Ball[] = []
  let wind = 0
  let depth = DEPTH
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, t: 0, seen: false, down: false, touch: false }
  let held: Ball | null = null // carried by the cursor
  let rolling: Ball | null = null // being rolled up by a press-and-drag

  const newFlake = (y: number): Flake => ({
    x: rand(-20, W + 20),
    y,
    r: 0.7 + 1.2 * Math.random() ** 1.6,
    squash: rand(0.55, 0.95),
    spin: rand(-0.8, 0.8),
    rot: rand(0, Math.PI),
    sway: rand(2, 7),
    rate: rand(0.7, 1.4),
    phase: rand(0, Math.PI * 2),
  })

  const col = (x: number) => clamp(Math.floor(x / COL), 0, snow.length - 1)
  const depthAt = (x: number) => snow[col(x)] ?? 0
  // Drop an area of snow around x as a soft mound.
  const deposit = (x: number, area: number, spread: number) => {
    const a = col(x - spread * 2)
    const b = col(x + spread * 2)
    let sum = 0
    const w = (i: number) => Math.exp(-((((i + 0.5) * COL - x) / spread) ** 2))
    for (let i = a; i <= b; i++) sum += w(i)
    if (sum > 0) for (let i = a; i <= b; i++) snow[i] += ((area / COL) * w(i)) / sum
  }

  const fit = () => {
    const oldDpr = dpr
    dpr = Math.min(2, window.devicePixelRatio || 1)
    W = canvas.clientWidth
    H = canvas.clientHeight
    // a bit shallower in short windows, so the drift stays off the last line of the page
    depth = Math.min(DEPTH, H * 0.04)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    if (dpr !== oldDpr) paper = makePaper(dpr)
    const next = new Float32Array(Math.ceil(W / COL) + 1)
    // newly exposed columns start at the depth of the old edge
    for (let i = 0; i < next.length; i++) next[i] = snow.length ? snow[Math.min(i, snow.length - 1)] : 0
    snow = next
    const n = Math.round(W * H * FLAKES_PER_PX)
    flakes = flakes.slice(0, n).filter((f) => f.x < W + 30)
    while (flakes.length < n) flakes.push(newFlake(rand(0, H)))
  }

  // ---- cursor ----

  const ballAt = (x: number, y: number) => balls.find((b) => Math.hypot(x - b.x, y - b.y) < b.r + 4)
  const inDrift = (x: number, y: number) => depthAt(x) > 3 && y > H - depthAt(x) - 3
  // Never take a click meant for a text link or button under the snow. Whole-card links are
  // big enough to click above it, so there the snow wins.
  const overControl = (x: number, y: number) =>
    document.elementsFromPoint(x, y).some((el) => {
      const control = el !== canvas && el.closest("a, button, input, textarea, select, [role=button]")
      return control && control.getBoundingClientRect().height < 80
    })
  const wants = (x: number, y: number) => (ballAt(x, y) || inDrift(x, y)) && !overControl(x, y)

  const plough = (x0: number, x1: number, y: number) => {
    const dir = Math.sign(x1 - x0)
    if (!dir) return
    let moved = 0
    const a = col(Math.min(x0, x1) - PLOUGH)
    const b = col(Math.max(x0, x1) + PLOUGH)
    for (let i = a; i <= b; i++) {
      const cx = (i + 0.5) * COL
      const off = cx < Math.min(x0, x1) ? Math.min(x0, x1) - cx : cx > Math.max(x0, x1) ? cx - Math.max(x0, x1) : 0
      // the cursor cuts a round-bottomed channel, always leaving a dusting behind
      const floor = Math.max(1.2, H - y - Math.sqrt(Math.max(0, PLOUGH * PLOUGH - off * off)))
      if (off < PLOUGH && snow[i] > floor) {
        moved += (snow[i] - floor) * COL
        snow[i] = floor
      }
    }
    if (moved <= 0) return

    if (pointer.down) {
      if (!rolling) {
        rolling = { x: x1 + dir * 6, y: 0, vx: 0, vy: 0, r: 4, rot: 0, shape: rand(0, 6), mode: "ground" }
        balls.push(rolling)
        if (balls.length > 6) balls.shift()
      }
      const r = Math.min(BALL_MAX, Math.sqrt(rolling.r ** 2 + (moved * 0.5) / Math.PI))
      const packed = Math.PI * (r * r - rolling.r ** 2)
      rolling.r = r
      deposit(x1 + dir * (r * 2 + 26), Math.max(0, moved - packed) * 0.35, 38)
      return
    }

    // pushed ahead of the cursor, with some of it kicked up as clumps
    const kicked = Math.min(6, Math.floor(moved / 40 + Math.random()))
    let thrown = 0
    for (let k = 0; k < kicked && clumps.length < 60; k++) {
      const r = rand(1, 3.8)
      thrown += Math.PI * r * r
      clumps.push({
        x: x1 + dir * rand(0, 14),
        y: H - depthAt(x1) - rand(2, 8),
        vx: clamp(pointer.vx * rand(0.15, 0.5), -420, 420) + rand(-40, 40),
        vy: -rand(90, 300),
        r,
        shape: rand(0, 6),
      })
    }
    // (part of it just compacts, or the pile would tower)
    deposit(x1 + dir * 50, Math.max(0, moved - thrown) * 0.45, 42)
  }

  const track = (e: PointerEvent) => {
    const dt = Math.max(0.004, (e.timeStamp - pointer.t) / 1000)
    if (pointer.seen && dt < 0.2) {
      const k = 0.5
      pointer.vx += ((e.clientX - pointer.x) / dt - pointer.vx) * k
      pointer.vy += ((e.clientY - pointer.y) / dt - pointer.vy) * k
    } else {
      pointer.vx = pointer.vy = 0
    }
    pointer.t = e.timeStamp
    pointer.x = e.clientX
    pointer.y = e.clientY
    pointer.touch = e.pointerType === "touch"
  }

  const onMove = (e: PointerEvent) => {
    if (!e.isPrimary) return
    const px = pointer.x
    const py = pointer.y
    const fresh = !pointer.seen || (e.timeStamp - pointer.t > 200 && !pointer.down)
    track(e)
    pointer.seen = true
    // the canvas only takes the pointer while it's on something you can grab
    const grab = held || rolling || (!pointer.touch && !(pointer.down && !rolling) && wants(pointer.x, pointer.y))
    canvas.style.pointerEvents = grab ? "auto" : "none"
    canvas.style.cursor = held ? "grabbing" : "grab"
    if (held || fresh) return
    if (pointer.touch && !pointer.down) return
    if (Math.max(py, pointer.y) > H - depth * 2.5) plough(px, pointer.x, rolling ? Math.max(pointer.y, H - 8) : pointer.y)
  }

  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return
    pointer.seen = false
    track(e)
    pointer.seen = true
    if (!wants(e.clientX, e.clientY)) return
    pointer.down = true
    canvas.style.pointerEvents = "auto"
    e.preventDefault()
    held = ballAt(e.clientX, e.clientY) ?? null
    if (held) {
      held.mode = "held"
      canvas.style.cursor = "grabbing"
    }
  }

  const onUp = (e: PointerEvent) => {
    if (!e.isPrimary) return
    // a pause before letting go means drop it, not throw it
    const still = e.timeStamp - pointer.t > 90
    const vx = still ? 0 : clamp(pointer.vx, -1600, 1600)
    const vy = still ? 0 : clamp(pointer.vy, -1600, 1600)
    if (held) {
      held.mode = "air"
      held.vx = vx
      held.vy = vy
    } else if (rolling) {
      rolling.vx = clamp(vx * 0.6, -420, 420)
    }
    held = null
    rolling = null
    pointer.down = false
    canvas.style.pointerEvents = "none"
  }

  // On touch, claim the gesture only when it starts on a ball or the drift; otherwise the page scrolls.
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0]
    if (e.touches.length === 1 && wants(t.clientX, t.clientY) && e.cancelable) e.preventDefault()
  }

  // ---- step ----

  const burst = (b: Ball) => {
    const area = Math.PI * b.r * b.r
    const n = Math.round(6 + b.r * 0.6)
    let used = 0
    for (let k = 0; k < n; k++) {
      const r = rand(1.2, Math.max(1.6, b.r * 0.24))
      used += Math.PI * r * r
      clumps.push({ x: b.x + rand(-b.r, b.r) * 0.7, y: H - depthAt(b.x) - 3, vx: b.vx * 0.35 + rand(-190, 190), vy: -rand(90, 380), r, shape: rand(0, 6) })
    }
    deposit(b.x, Math.max(0, area - used), b.r * 1.1)
  }

  const step = (dt: number, elapsed: number, t: number) => {
    // build-up: uses real elapsed time, so it also catches up after the tab was in the background
    const k = 1 - Math.exp(-elapsed / FILL)
    for (let i = 0; i < snow.length; i++) {
      const target = depth * bumps(i * COL)
      if (snow[i] < target) snow[i] += (target - snow[i]) * k
    }
    // snow slumps where it's too steep to stand
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < snow.length; i++) {
        const d = snow[i] - snow[i - 1]
        const over = Math.abs(d) - COL * 0.6
        if (over > 0) {
          const m = Math.sign(d) * over * 0.25
          snow[i] -= m
          snow[i - 1] += m
        }
      }
    }

    // and sharp crests and corners round off, while the gentle bumps stay
    for (let i = 1; i < snow.length - 1; i++) {
      const bend = (snow[i - 1] + snow[i + 1]) / 2 - snow[i]
      if (Math.abs(bend) > 0.18) {
        const m = (bend - Math.sign(bend) * 0.18) * 0.3
        snow[i] += m
        snow[i - 1] -= m / 2
        snow[i + 1] -= m / 2
      }
    }

    wind += (3 * Math.sin(t * 0.13) + 2 * Math.sin(t * 0.31 + 1) - wind) * Math.min(1, dt)
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i]
      f.y += (3 + 17 * f.r) * dt
      f.x += (wind + f.sway * Math.cos(t * f.rate + f.phase)) * dt
      f.rot += f.spin * dt
      if (f.x < -30) f.x += W + 60
      if (f.x > W + 30) f.x -= W + 60
      if (f.y > H - depthAt(f.x)) flakes[i] = newFlake(rand(-20, 0))
    }

    clumps = clumps.filter((c) => {
      c.vy += GRAVITY * dt
      c.x += c.vx * dt
      c.y += c.vy * dt
      if (c.x < -20 || c.x > W + 20) return false
      if (c.vy > 0 && c.y > H - depthAt(c.x)) {
        deposit(c.x, Math.PI * c.r * c.r, 5)
        return false
      }
      return true
    })

    balls = balls.filter((b) => {
      const px = b.x
      if (b === held) {
        const e = 1 - Math.exp(-dt * 30)
        b.x += (pointer.x - b.x) * e
        b.y += (pointer.y - b.y) * e
      } else if (b.mode === "air") {
        b.vy += GRAVITY * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        if (b.vy > 0 && b.y + b.r * 0.8 > H - depthAt(b.x)) {
          // a hard landing breaks it, a soft one settles into the drift
          if (b.vy > 620) {
            if (b.x > -b.r && b.x < W + b.r) burst(b)
            return false
          }
          b.mode = "ground"
          b.vy = 0
        }
      } else {
        if (b === rolling) {
          // rides just ahead of the cursor
          const side = Math.sign(pointer.vx) || Math.sign(b.x - pointer.x) || 1
          b.x += (pointer.x + side * b.r * 0.9 - b.x) * (1 - Math.exp(-dt * 18))
        } else {
          b.x += b.vx * dt
          b.vx *= Math.exp(-dt * 2.6)
          // keeps picking up snow while it coasts
          if (Math.abs(b.vx) > 25 && b.r < BALL_MAX) {
            const i = col(b.x)
            const take = Math.max(0, snow[i] - 1.2)
            snow[i] -= take
            b.r = Math.min(BALL_MAX, Math.sqrt(b.r ** 2 + (take * COL * 0.5) / Math.PI))
          }
        }
        // sits a little sunk in, and is slowly buried deeper as the snow rises
        const rest = H - Math.min(depthAt(b.x), b.r * 0.9) - b.r * 0.82
        b.y = b.y ? b.y + (rest - b.y) * (1 - Math.exp(-dt * 16)) : rest
      }
      if (b.mode !== "air") b.rot += (b.x - px) / b.r
      else b.rot += (b.vx / b.r) * dt * 0.3
      return b === rolling || (b.x > -b.r * 2 && b.x < W + b.r * 2)
    })
  }

  // ---- draw ----

  const draw = () => {
    const dark = document.documentElement.classList.contains("dark")
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, W, H)

    // white on dark; on the white page they'd vanish, so grey there
    g.fillStyle = dark ? "#fff" : "#8f959c"
    for (const f of flakes) {
      g.globalAlpha = (0.32 + 0.19 * f.r) * clamp(f.y / 70, 0, 1)
      g.beginPath()
      g.ellipse(f.x, f.y, f.r, f.r * f.squash, f.rot, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1

    g.fillStyle = paper
    g.beginPath()
    g.moveTo(-COL, H + 2)
    g.lineTo(-COL, H - snow[0])
    for (let i = 0; i < snow.length - 1; i++) {
      // smooth through the column midpoints
      const x = (i + 0.5) * COL
      g.quadraticCurveTo(x, H - snow[i], x + COL / 2, H - (snow[i] + snow[i + 1]) / 2)
    }
    g.lineTo(W + COL, H - snow[snow.length - 1])
    g.lineTo(W + COL, H + 2)
    g.closePath()
    g.fill()

    for (const c of clumps) {
      g.save()
      g.translate(c.x, c.y)
      lump(g, c.r, c.shape)
      g.fill()
      g.restore()
    }
    for (const b of balls) {
      g.save()
      g.translate(b.x, b.y)
      g.rotate(b.rot)
      lump(g, b.r, b.shape)
      g.fill()
      // faint rim so a ball still reads against the drift
      g.strokeStyle = "rgba(120,120,125,0.22)"
      g.lineWidth = 0.75
      g.stroke()
      g.restore()
    }
  }

  fit()
  const ro = new ResizeObserver(fit)
  ro.observe(canvas)
  window.addEventListener("pointermove", onMove)
  window.addEventListener("pointerdown", onDown)
  window.addEventListener("pointerup", onUp)
  window.addEventListener("pointercancel", onUp)
  window.addEventListener("touchstart", onTouch, { passive: false })

  let last = performance.now()
  let raf = requestAnimationFrame(function frame(now) {
    const elapsed = Math.max(0, (now - last) / 1000)
    last = now
    step(Math.min(0.033, elapsed), elapsed, now / 1000)
    draw()
    raf = requestAnimationFrame(frame)
  })

  return () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    window.removeEventListener("pointermove", onMove)
    window.removeEventListener("pointerdown", onDown)
    window.removeEventListener("pointerup", onUp)
    window.removeEventListener("pointercancel", onUp)
    window.removeEventListener("touchstart", onTouch)
  }
}

export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)
  // the writeup keeps its own look, and has no header to turn the snow off from
  const on = useSnow()
  const pathname = usePathname()
  const show = on && !pathname.startsWith("/mocap")

  useEffect(() => {
    if (show && ref.current) return run(ref.current)
  }, [show])

  if (!show) return null
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 size-full select-none" />
}
