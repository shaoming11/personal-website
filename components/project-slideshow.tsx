"use client"

import { useEffect, useRef, useState } from "react"
import type { ProjectItem } from "@/lib/data"
import { fs } from "@/lib/utils"

function Arrow({ dir, hidden, onClick }: { dir: "prev" | "next"; hidden: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={dir === "prev" ? "Previous project" : "Next project"}
      // Faded out rather than removed at either end, so it keeps focus and the arrow keys still work.
      aria-disabled={hidden}
      tabIndex={hidden ? -1 : 0}
      onClick={onClick}
      className={`absolute top-1/2 -mt-[22px] flex size-11 items-center justify-center ${dir === "prev" ? "left-1" : "right-1"} ${hidden ? "pointer-events-none opacity-0" : "cursor-pointer"}`}
    >
      {/* The thin ring keeps the button visible on white slides. */}
      <span className="flex size-7 items-center justify-center rounded-full bg-white/90 text-[#111111] ring-1 ring-black/15">
        <svg aria-hidden="true" className="size-3.5" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d={dir === "prev" ? "M8.5 3 4.5 7l4 4" : "M5.5 3l4 4-4 4"} />
        </svg>
      </span>
    </button>
  )
}

function CaptionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className="ml-2 text-foreground">
      <span className="trace-underline trace-rest">{children}</span>
    </a>
  )
}

// One project at a time: swipe, use the arrows (or arrow keys), or pick a dot. The caption underneath
// follows the slide, and only the clip on screen plays.
export function ProjectSlideshow({ items }: { items: (ProjectItem & { video: string })[] }) {
  const [at, setAt] = useState(0)
  const atRef = useRef(0)
  const track = useRef<HTMLDivElement>(null)
  const videos = useRef<(HTMLVideoElement | null)[]>([])
  // The slide a button is scrolling to; slides passed on the way are ignored until it lands.
  const target = useRef<number | null>(null)
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const show = (i: number) => {
    atRef.current = i
    setAt(i)
  }

  // Line the track up exactly with the current slide. A resize can leave it a few pixels off.
  const settle = () => {
    const el = track.current
    if (!el) return
    target.current = null
    const left = atRef.current * el.clientWidth
    if (Math.abs(el.scrollLeft - left) > 0.5) el.scrollTo({ left, behavior: "instant" })
  }

  const go = (i: number) => {
    const el = track.current
    if (!el || i < 0 || i >= items.length || i === atRef.current) return
    target.current = i
    show(i)
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollTo({ left: i * el.clientWidth, behavior: still ? "instant" : "smooth" })
  }

  const onScroll = () => {
    const el = track.current
    if (!el) return
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(settle, 180)
    const i = Math.round(el.scrollLeft / el.clientWidth)
    if (target.current !== null) {
      if (i === target.current) target.current = null
      return
    }
    if (i !== atRef.current) show(i)
  }

  const release = () => {
    target.current = null
  }

  useEffect(() => {
    const el = track.current
    if (!el) return
    const observer = new ResizeObserver(settle)
    observer.observe(el)
    return () => {
      observer.disconnect()
      clearTimeout(settleTimer.current)
    }
  }, [])

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () =>
      videos.current.forEach((v, i) => {
        if (!v) return
        if (i === at && !still.matches) v.play().catch(() => {})
        else v.pause()
      })
    sync()
    still.addEventListener("change", sync)
    return () => still.removeEventListener("change", sync)
  }, [at])

  const now = items[at]

  return (
    <figure>
      <div
        role="group"
        aria-label="Projects"
        className="relative"
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
          e.preventDefault()
          go(atRef.current + (e.key === "ArrowLeft" ? -1 : 1))
        }}
      >
        <div
          ref={track}
          onScroll={onScroll}
          onPointerDown={release}
          onWheel={release}
          className="flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-[6px] bg-[#d9d9d9] [scrollbar-width:none] dark:bg-[#2a2a2a] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, i) => (
            <div key={item.id} className="aspect-video w-full shrink-0 snap-start snap-always overflow-hidden">
              <video
                ref={(el) => {
                  videos.current[i] = el
                }}
                src={item.video}
                poster={item.video.replace(/\.mp4$/, "-poster.jpg")}
                // Only the current clip and its neighbours start loading.
                preload={Math.abs(i - at) <= 1 ? "auto" : "none"}
                loop
                muted
                playsInline
                aria-label={`${item.title} clip`}
                className="size-full object-cover object-top"
              />
            </div>
          ))}
        </div>
        <Arrow dir="prev" hidden={at === 0} onClick={() => go(at - 1)} />
        <Arrow dir="next" hidden={at === items.length - 1} onClick={() => go(at + 1)} />
      </div>
      <div className="flex justify-center">
        {items.map((item, i) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Show ${item.title}`}
            aria-current={i === at}
            onClick={() => go(i)}
            className="flex h-9 w-[18px] cursor-pointer items-center justify-center"
          >
            <span className={`size-1.5 rounded-full ${i === at ? "bg-foreground" : "bg-foreground/25"}`} />
          </button>
        ))}
      </div>
      <figcaption aria-live="polite" className="text-balance text-center" style={{ fontSize: fs(14.2), lineHeight: 1.7 }}>
        <span className="font-medium text-foreground">{now.title}.</span> {now.caption ?? now.description}.
        <span className="whitespace-nowrap">
          {now.github && <CaptionLink href={now.github}>Code</CaptionLink>}
          {now.demo && <CaptionLink href={now.demo}>Devpost</CaptionLink>}
        </span>
      </figcaption>
    </figure>
  )
}
