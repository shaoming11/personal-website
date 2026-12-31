"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { email, navItems } from "@/lib/data"

// `rest` keeps a faint underline showing before hover, as the home page's links do.
export function EmailButton({ rest = false }: { rest?: boolean } = {}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const visible = pos !== null
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (!visible) return
    const follow = (e: MouseEvent) => setPos({ x: e.clientX, y: e.clientY })
    window.addEventListener("mousemove", follow)
    return () => window.removeEventListener("mousemove", follow)
  }, [visible])

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    // Keyboard activation has no pointer position; anchor to the button instead.
    const rect = e.currentTarget.getBoundingClientRect()
    const start = e.detail === 0 ? { x: rect.left, y: rect.bottom } : { x: e.clientX, y: e.clientY }
    try {
      await navigator.clipboard.writeText(email)
    } catch {
      window.location.href = `mailto:${email}`
      return
    }
    setPos(start)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPos(null), 1200)
  }

  return (
    <>
      <button type="button" onClick={copy} title={email} className="cursor-pointer">
        <span className={rest ? "trace-underline trace-rest" : "trace-underline"}>Email</span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {visible ? "Email copied" : ""}
      </span>
      {/* Portaled to body so position: fixed always tracks the viewport, whatever the ancestors do. */}
      {pos &&
        createPortal(
          <span
            aria-hidden="true"
            className="pointer-events-none fixed z-(--z-overlay) border border-foreground bg-background px-stack-xs text-caption text-foreground"
            style={{
              // Flip to the cursor's left near the right edge so the box isn't clipped.
              ...(pos.x + 100 > window.innerWidth ? { right: window.innerWidth - pos.x + 14 } : { left: pos.x + 14 }),
              top: pos.y + 14,
            }}
          >
            Copied!
          </span>,
          document.body,
        )}
    </>
  )
}

type Bar = { left: number; top: number; width: number }

// The top of every page: my name, which leads home, and the pages, with the current one underlined.
function SiteHeader() {
  const pathname = usePathname()
  // Only the home page is about the name, so only there is it the heading.
  const Name = pathname === "/" ? "h1" : "p"
  const rowRef = useRef<HTMLElement>(null)
  const labelRefs = useRef<Record<string, HTMLSpanElement | null>>({})
  const [bar, setBar] = useState<Bar | null>(null)
  // Off for the first placement so the bar doesn't slide in from the corner on load.
  const [slide, setSlide] = useState(false)

  // Put the active-tab underline under the current tab's label; the transition slides it between tabs.
  useLayoutEffect(() => {
    const measure = () => {
      const current = navItems.find((item) => item.href === pathname)
      const label = current ? labelRefs.current[current.id] : null
      const row = rowRef.current
      if (!label || !row) return setBar(null)
      const r = row.getBoundingClientRect()
      const l = label.getBoundingClientRect()
      setBar({ left: l.left - r.left, top: l.bottom - r.top - 1, width: l.width })
    }
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [pathname])

  useEffect(() => {
    const id = requestAnimationFrame(() => setSlide(true))
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <header className="flex flex-wrap items-baseline justify-between gap-x-stack-lg gap-y-stack-xs">
      <Name className="text-title text-foreground">{pathname === "/" ? "Shaoming Wu" : <Link href="/">Shaoming Wu</Link>}</Name>
      <nav ref={rowRef} aria-label="Pages" className="relative flex gap-x-stack-md">
        {navItems.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <span
                ref={(el) => {
                  labelRefs.current[item.id] = el
                }}
                className="pb-stack-2xs"
              >
                {item.label}
              </span>
            </Link>
          )
        })}
        {bar && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-0 h-px bg-foreground ${slide ? "transition-[transform,width] duration-(--duration-trace) ease-trace motion-reduce:transition-none" : ""}`}
            style={{ top: bar.top, width: bar.width, transform: `translateX(${bar.left}px)` }}
          />
        )}
      </nav>
    </header>
  )
}

// Every page sits in this: the header and one centred column, the same width and margins everywhere.
// `behind` is drawn under the column (the mountain on the home page).
export function PageShell({ children, behind }: { children: React.ReactNode; behind?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background px-gutter text-body text-muted-foreground">
      {behind}
      <main className="relative z-(--z-content) mx-auto w-full max-w-column py-page">
        <SiteHeader />
        {children}
      </main>
    </div>
  )
}
