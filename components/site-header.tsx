"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { SnowToggle } from "@/components/snow"
import { email, navItems, socials } from "@/lib/data"
import { fs } from "@/lib/utils"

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
            className="pointer-events-none fixed z-50 border border-foreground bg-background px-2 text-foreground"
            style={{
              // Flip to the cursor's left near the right edge so the box isn't clipped.
              ...(pos.x + 100 > window.innerWidth ? { right: window.innerWidth - pos.x + 14 } : { left: pos.x + 14 }),
              top: pos.y + 14,
              fontFamily: "var(--font-hanken), system-ui, -apple-system, sans-serif",
              fontSize: fs(13),
              lineHeight: 1.8,
            }}
          >
            Copied!
          </span>,
          document.body,
        )}
    </>
  )
}

export function SiteHeader() {
  return (
    <header
      className="flex flex-wrap items-baseline justify-between gap-x-stack-lg gap-y-stack-2xs px-gutter pt-gutter text-foreground"
      style={{ fontSize: fs(16), lineHeight: 1.7 }}
    >
      <Link href="/">
        <span className="trace-underline">Shaoming Wu</span>
      </Link>
      <nav aria-label="Social links" className="flex flex-wrap gap-x-stack-md">
        {socials.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target={s.href.startsWith("http") ? "_blank" : undefined}
            rel={s.href.startsWith("http") ? "noreferrer noopener" : undefined}
          >
            <span className="trace-underline">{s.label}</span>
          </a>
        ))}
        <EmailButton />
        <SnowToggle />
      </nav>
    </header>
  )
}

export function BackLink() {
  return (
    <Link href="/" className="inline-flex items-center gap-[calc(var(--text-scale)*10px)] text-muted-foreground hover:text-foreground">
      <svg aria-hidden="true" style={{ width: fs(16), height: fs(16) }} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 8H2M7 3 2 8l5 5" />
      </svg>
      <span className="trace-underline">About</span>
    </Link>
  )
}

type Bar = { left: number; top: number; width: number }

export function SectionsNav() {
  const pathname = usePathname()
  const rowRef = useRef<HTMLDivElement>(null)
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
    <nav aria-label="Sections" className="flex flex-col items-start">
      <BackLink />
      <div ref={rowRef} className="relative flex flex-wrap gap-x-stack-md">
        {navItems.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`transition-colors duration-300 ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <span
                ref={(el) => {
                  labelRefs.current[item.id] = el
                }}
                className="pb-[2px]"
              >
                {item.label}
              </span>
            </Link>
          )
        })}
        {bar && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-0 h-px bg-foreground ${slide ? "transition-[transform,width] duration-[450ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none" : ""}`}
            style={{ top: bar.top, width: bar.width, transform: `translateX(${bar.left}px)` }}
          />
        )}
      </div>
    </nav>
  )
}

export function PageShell({
  children,
  nav,
  mainClassName = "mt-page",
  fit = false,
}: {
  children: React.ReactNode
  nav?: React.ReactNode
  mainClassName?: string
  // Lock the page to one viewport (no scrolling) on screens big enough to fit it.
  fit?: boolean
}) {
  return (
    <div
      className={`bg-background text-foreground ${fit ? "min-h-dvh lg:[@media(min-height:800px)]:h-dvh lg:[@media(min-height:800px)]:overflow-hidden" : "min-h-screen pb-page"}`}
      style={{ fontFamily: "var(--font-hanken), system-ui, -apple-system, sans-serif", fontSize: fs(17), lineHeight: 2.4 }}
    >
      <SiteHeader />
      <main className={`mx-auto w-full max-w-[1020px] px-gutter ${mainClassName}`}>
        {nav}
        {children}
      </main>
    </div>
  )
}
