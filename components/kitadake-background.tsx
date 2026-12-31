"use client"

// The view from the bench yard of Kitadake Kata-no-koya toward Mount Fuji, dithered, fixed
// behind the page. It takes the page's own background and text colours, so it follows the
// light/dark theme. It is a first-person view: moving the mouse turns the camera (left toward Fuji). With reduced motion it draws once and stays still; if WebGL is missing
// the saved still shows instead.

import { useEffect, useRef, useState } from "react"
import { Reenie_Beanie } from "next/font/google"
import { DEFAULTS, type KitadakeEngine, type KitadakeOptions } from "@/lib/kitadake/engine"
import { SITE, sunAt } from "@/lib/kitadake/site"

const hand = Reenie_Beanie({ subsets: ["latin"], weight: "400" })

// the time in Toronto right now, as hours 0..24
function torontoHours() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date())
  const get = (t: string) => Number(parts.find((x) => x.type === t)?.value ?? 0)
  return (get("hour") % 24) + get("minute") / 60
}

function clockText(hours: number) {
  const m = Math.round(hours * 60) % 1440
  const h = Math.floor(m / 60)
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`
}

// A small 24-hour dial: noon at the top, midnight at the bottom, the line across is the
// horizon. It shows Toronto time; drag the sun round it (or use the arrow keys) to move the
// sun over the mountain, and press "now" to go back to the real time.
function SunClock({ hours, live, onChange, onReset }: { hours: number; live: boolean; onChange: (h: number) => void; onReset: () => void }) {
  const ref = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)
  const [open, setOpen] = useState(false)
  const pick = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const a = Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2)))
    // snap to five minutes
    onChange(Math.round((((12 + (a / (2 * Math.PI)) * 24) % 24) + 24) % 24 * 12) / 12 % 24)
  }
  const a = ((hours - 12) / 24) * 2 * Math.PI
  const sx = 32 + 23 * Math.sin(a)
  const sy = 32 - 23 * Math.cos(a)
  const up = sunAt(hours).elevation > 0
  // Only where the margin beside the text column has room for it. On narrower screens it would cover
  // the projects, so the page shows the terrain credit under them instead.
  return (
    <div className="pointer-events-none fixed right-dock bottom-dock z-(--z-dock) hidden flex-col items-end gap-stack-xs text-micro text-foreground lg:flex">
      {/* what the picture is: the story shows on hover, on keyboard focus, or on a tap */}
      <div className="group pointer-events-auto relative">
        <button
          type="button"
          aria-expanded={open}
          aria-describedby="kitadake-about"
          onClick={() => setOpen((o) => !o)}
          onBlur={() => setOpen(false)}
          className="cursor-help bg-background/85 px-stack-sm py-stack-xs text-muted-foreground underline decoration-dotted underline-offset-4 backdrop-blur-sm hover:text-foreground"
        >
          what am i looking at?
        </button>
        <p
          id="kitadake-about"
          role="tooltip"
          className={`absolute right-0 bottom-full mb-stack-xs w-note border border-foreground/15 bg-background p-stack-sm text-pretty text-caption text-foreground shadow-lg transition-opacity duration-(--duration-quick) group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 motion-reduce:transition-none ${open ? "visible opacity-100" : "invisible opacity-0"}`}
        >
          This is Mount Kitadake, 3,193 m, the second-highest peak in Japan. In the summer, a couple of friends and I decided to climb it. It was an 8-hour nonstop hike and I burned 2,000 calories. Hardest thing I&rsquo;ve ever done.
        </p>
      </div>
      <div className="pointer-events-auto flex items-center gap-stack-xs bg-background/85 p-stack-xs backdrop-blur-sm select-none">
      <div className="flex flex-col items-end">
        <span className="tabular-nums">{clockText(hours)}</span>
        {live ? (
          <span className="text-muted-foreground">Toronto</span>
        ) : (
          <button type="button" onClick={onReset} className="cursor-pointer text-muted-foreground underline underline-offset-2 hover:text-foreground">
            back to now
          </button>
        )}
        {/* required source credit for the elevation data */}
        <a href={SITE.credit.href} target="_blank" rel="noreferrer noopener" title={SITE.credit.text} className="text-muted-foreground/70 hover:text-foreground">
          terrain: 国土地理院
        </a>
      </div>
      <svg
        ref={ref}
        viewBox="0 0 64 64"
        role="slider"
        tabIndex={0}
        aria-label="Time of day on the mountain"
        aria-valuemin={0}
        aria-valuemax={24}
        aria-valuenow={Math.round(hours * 100) / 100}
        aria-valuetext={clockText(hours)}
        className="size-dial cursor-grab touch-none rounded-full outline-offset-2 active:cursor-grabbing"
        onPointerDown={(e) => {
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        }}
        onPointerMove={(e) => dragging.current && pick(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.25 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.25 : 0
          if (!step) return
          e.preventDefault()
          onChange((hours + step + 24) % 24)
        }}
      >
        <circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
        <line x1="3" y1="32" x2="61" y2="32" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="2 3" />
        {[0, 6, 12, 18].map((h) => {
          const t = ((h - 12) / 24) * 2 * Math.PI
          return <line key={h} x1={32 + 27 * Math.sin(t)} y1={32 - 27 * Math.cos(t)} x2={32 + 30 * Math.sin(t)} y2={32 - 30 * Math.cos(t)} stroke="currentColor" strokeOpacity="0.7" strokeWidth="1" />
        })}
        {/* the sun: filled while it is up, an outline at night */}
        <circle cx={sx} cy={sy} r="5" fill={up ? "var(--sun)" : "var(--background)"} stroke={up ? "var(--sun)" : "currentColor"} strokeWidth="1.3" />
      </svg>
      </div>
    </div>
  )
}

// Resolve any CSS colour (oklch included) to sRGB bytes.
function cssRgb(value: string): [number, number, number] {
  const c = document.createElement("canvas")
  c.width = c.height = 1
  const x = c.getContext("2d", { willReadFrequently: true })!
  x.fillStyle = value
  x.fillRect(0, 0, 1, 1)
  const d = x.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

type Props = Partial<KitadakeOptions> & {
  className?: string
  // hold the mist at this moment (seconds) instead of animating
  freezeAt?: number
  // the handwritten "fuji!" note with its arrow
  label?: boolean
  // the Toronto-time dial in the bottom right that moves the sun
  clock?: boolean
  // fix the time of day (hours, 0..24) instead of following the clock
  hour?: number
  // font class for the note (defaults to Reenie Beanie)
  labelClassName?: string
}

export function KitadakeBackground({ className = "", freezeAt, label = true, clock = true, hour, labelClassName = hand.className, ...options }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<KitadakeEngine | null>(null)
  const noteRef = useRef<HTMLDivElement>(null)
  // null follows Toronto's clock; a number is a time the visitor dragged the sun to
  const [picked, setPicked] = useState<number | null>(null)
  const [nowHours, setNowHours] = useState<number | null>(null)
  const hours = hour ?? picked ?? nowHours ?? 18
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading")
  const opts = { ...DEFAULTS, ...options }
  const key = `${opts.palette}|${opts.strength}|${opts.quiet}|${opts.column}|${opts.cell}|${opts.extent}`

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let raf = 0
    let alive = true
    let ro: ResizeObserver | null = null
    let mo: MutationObserver | null = null
    const still = freezeAt !== undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const t0 = performance.now()
    const now = () => freezeAt ?? 40 + (performance.now() - t0) / 1000

    import("@/lib/kitadake/engine").then(({ createKitadake }) => {
      if (!alive) return
      let eng: KitadakeEngine | null = null
      try {
        eng = createKitadake(canvas)
      } catch {
        eng = null
      }
      if (!eng) return setState("fallback")
      engineRef.current = eng
      // keep the note's arrow tip on Fuji's summit after every draw
      const draw = eng.frame
      eng.frame = (seconds?: number, ease?: boolean) => {
        draw(seconds, ease)
        const note = noteRef.current
        const at = eng.project(SITE.fuji.azimuth, SITE.fuji.elevation)
        // left out while Fuji is behind the text column, where the tiles would half cover it
        const column = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--container-column"))
        const clear = at && note && Math.abs(at.x - window.innerWidth / 2) > (column + note.firstElementChild!.clientWidth) / 2
        if (note) note.style.transform = clear ? `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)` : "translate(-999px, -999px)"
      }
      if (process.env.NODE_ENV !== "production") (window as unknown as { __kitadake: unknown }).__kitadake = eng

      const syncColors = () => {
        // the theme's own variables; the body colours are the fallback
        const root = getComputedStyle(document.documentElement)
        const body = getComputedStyle(document.body)
        const bg = root.getPropertyValue("--background").trim() || body.backgroundColor
        const fg = root.getPropertyValue("--foreground").trim() || body.color
        eng.setColors(cssRgb(bg), cssRgb(fg), cssRgb(root.getPropertyValue("--sun").trim()))
        eng.frame(now())
      }
      const fit = () => {
        eng.resize()
        eng.frame(now())
      }
      mo = new MutationObserver(() => requestAnimationFrame(syncColors))
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] })
      ro = new ResizeObserver(fit)
      ro.observe(canvas)

      eng.ready.then(
        () => {
          if (!alive) return
          eng.resize()
          syncColors()
          setState("ready")
          if (still) return
          // the mist drifts slowly, so 20 frames a second is plenty; while the camera is
          // turning it draws every frame
          let last = 0
          const loop = (t: number) => {
            raf = requestAnimationFrame(loop)
            if (document.hidden || (!eng.moving && t - last < 50)) return
            last = t
            eng.frame(now())
          }
          raf = requestAnimationFrame(loop)
        },
        () => alive && setState("fallback"),
      )
    })

    // First-person look: the camera follows the mouse, no button needed.
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || freezeAt !== undefined) return
      engineRef.current?.aim(e.clientX / window.innerWidth, e.clientY / window.innerHeight)
      // with reduced motion there is no loop, so follow directly without easing
      if (still) engineRef.current?.frame(now(), false)
    }
    window.addEventListener("pointermove", move, { passive: true })

    return () => {
      alive = false
      window.removeEventListener("pointermove", move)
      cancelAnimationFrame(raf)
      ro?.disconnect()
      mo?.disconnect()
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [freezeAt])

  useEffect(() => {
    const eng = engineRef.current
    if (!eng || state !== "ready") return
    // the quiet band behind the text is as wide as the page's column
    const root = getComputedStyle(document.documentElement)
    const token = (name: string, fallback: number) => parseFloat(root.getPropertyValue(name)) || fallback
    eng.setOptions({ ...opts, column: options.column ?? token("--container-column", opts.column), cell: options.cell ?? token("--dither-cell", opts.cell) })
    eng.frame()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, state])

  // follow the real clock
  useEffect(() => {
    setNowHours(torontoHours())
    const id = setInterval(() => setNowHours(torontoHours()), 20000)
    return () => clearInterval(id)
  }, [])

  // the sun follows the time
  useEffect(() => {
    const eng = engineRef.current
    if (!eng || state !== "ready") return
    const sun = sunAt(hours)
    eng.setSun(sun.azimuth, sun.elevation)
    eng.frame()
  }, [hours, state])

  return (
    <>
    {clock && hour === undefined && nowHours !== null && <SunClock hours={hours} live={picked === null} onChange={setPicked} onReset={() => setPicked(null)} />}
    <div aria-hidden="true" className={`pointer-events-none fixed top-0 left-0 z-(--z-behind) h-lvh w-full ${className}`}>
      {state === "fallback" && (
        <>
          <div className="absolute inset-0 bg-[url(/kitadake/still-light.png)] bg-cover bg-center dark:hidden" />
          <div className="absolute inset-0 hidden bg-[url(/kitadake/still-dark.png)] bg-cover bg-center dark:block" />
        </>
      )}
      {label && (
        <div ref={noteRef} className="absolute top-0 left-0 z-(--z-content) text-foreground" style={{ transform: "translate(-999px, -999px)", opacity: state === "ready" ? 0.9 : 0 }}>
          {/* the arrow tip sits a few px above the summit; the word sits right above the arrow */}
          <div className="absolute bottom-stack-xs left-0 flex -translate-x-1/2 flex-col items-center">
            <span className={`${labelClassName} -rotate-6 whitespace-nowrap text-hand`}>
              fuji!
            </span>
            <svg width="26" height="40" viewBox="0 0 26 40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mt-stack-2xs">
              <path d="M15 2c-5 9-6 20-2.5 35" />
              <path d="M6.5 29.5 12.6 37.4 16.8 28" />
            </svg>
          </div>
        </div>
      )}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 size-full ${freezeAt === undefined ? "transition-opacity duration-(--duration-reveal) motion-reduce:transition-none" : ""}`}
        style={{ opacity: state === "ready" ? 1 : 0, imageRendering: "pixelated" }}
      />
    </div>
    </>
  )
}
