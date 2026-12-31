"use client"

import { useEffect, useRef, useState } from "react"
import { ProjectLinks } from "@/components/project-links"
import type { ProjectItem } from "@/lib/data"

function Arrow({ dir, hidden, onClick }: { dir: "prev" | "next"; hidden: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={dir === "prev" ? "Previous project" : "Next project"}
      // Faded out rather than removed at either end, so it keeps focus and the arrow keys still work.
      aria-disabled={hidden}
      tabIndex={hidden ? -1 : 0}
      onClick={onClick}
      className={`absolute inset-y-0 my-auto flex size-tap items-center ${dir === "prev" ? "left-0 justify-start pl-stack-xs" : "right-0 justify-end pr-stack-xs"} ${hidden ? "pointer-events-none opacity-0" : "cursor-pointer"}`}
    >
      <span className="flex items-center justify-center bg-background p-stack-xs text-foreground">
        <svg aria-hidden="true" className="link-icon" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d={dir === "prev" ? "M8.5 3 4.5 7l4 4" : "M5.5 3l4 4-4 4"} />
        </svg>
      </span>
    </button>
  )
}

// One clip, in its own colours. With reduced motion on it stays on its first frame.
function Clip({ src, label, playing, near }: { src: string; label: string; playing: boolean; near: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => {
      if (playing && !still.matches) video.play().catch(() => {})
      else video.pause()
    }
    sync()
    still.addEventListener("change", sync)
    return () => still.removeEventListener("change", sync)
  }, [playing])
  return (
    <video
      ref={ref}
      src={src}
      poster={src.replace(/\.mp4$/, "-poster.jpg")}
      preload={near ? "auto" : "none"}
      loop
      muted
      playsInline
      aria-label={`${label} clip`}
      className="size-full object-cover object-top"
    />
  )
}

// How far apart two slides are, gap included.
const stepOf = (track: HTMLElement) => {
  const [first, second] = track.children as unknown as HTMLElement[]
  return second ? second.offsetLeft - first.offsetLeft : track.clientWidth
}

// One project at a time: swipe, use the arrows (or arrow keys), or pick a square. The text underneath
// follows the slide, and only the clip on screen plays.
export function ProjectSlideshow({ items }: { items: (ProjectItem & { video: string })[] }) {
  const [at, setAt] = useState(0)
  const atRef = useRef(0)
  const track = useRef<HTMLDivElement>(null)
  // The slide a button chose. It holds until the visitor scrolls by hand, so passing or overshooting a
  // slide never changes the choice.
  const target = useRef<number | null>(null)
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const show = (i: number) => {
    atRef.current = i
    setAt(i)
  }

  const settleSoon = () => {
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => settle(), 180)
  }

  // Line the track up exactly with the current slide: after a resize, or if a button's scroll missed it.
  const settle = () => {
    const el = track.current
    if (!el) return
    const left = atRef.current * stepOf(el)
    if (Math.abs(el.scrollLeft - left) > 1) el.scrollTo({ left, behavior: "instant" })
  }

  const go = (i: number) => {
    const el = track.current
    if (!el || i < 0 || i >= items.length || i === atRef.current) return
    target.current = i
    show(i)
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollTo({ left: i * stepOf(el), behavior: still ? "instant" : "smooth" })
    settleSoon()
  }

  const onScroll = () => {
    const el = track.current
    if (!el) return
    if (target.current !== null) return settleSoon()
    const i = Math.round(el.scrollLeft / stepOf(el))
    if (i !== atRef.current) show(i)
  }

  // A swipe or a scroll by hand takes over from the buttons.
  const release = () => {
    target.current = null
    clearTimeout(settleTimer.current)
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
          // the gap keeps a sliver of the next clip from showing at the edge
          ref={track}
          onScroll={onScroll}
          onPointerDown={release}
          onWheel={release}
          className="flex gap-stack-xs snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, i) => (
            <div key={item.id} className="aspect-video w-full shrink-0 snap-start snap-always overflow-hidden bg-background">
              {/* Only the current clip and its neighbours start loading. */}
              <Clip src={item.video} label={item.title} playing={i === at} near={Math.abs(i - at) <= 1} />
            </div>
          ))}
        </div>
        <Arrow dir="prev" hidden={at === 0} onClick={() => go(at - 1)} />
        <Arrow dir="next" hidden={at === items.length - 1} onClick={() => go(at + 1)} />
        {/* As far from the edge as the arrows are. The blend turns the squares dark on bright footage and light on
            dark footage. Swipes still pass beside them. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center mix-blend-difference">
          {items.map((item, i) => (
            <button key={item.id} type="button" aria-label={`Show ${item.title}`} aria-current={i === at} onClick={() => go(i)} className="pointer-events-auto cursor-pointer px-stack-2xs py-stack-xs">
              <span className={`block size-pip bg-pip ${i === at ? "" : "opacity-40"}`} />
            </button>
          ))}
        </div>
      </div>
      <figcaption aria-live="polite" className="mt-stack-sm flex flex-col gap-stack-2xs text-label">
        <div className="flex items-baseline justify-between gap-x-stack-sm text-foreground">
          <h2 className="min-w-0">
            <strong>{now.title}</strong>
          </h2>
          <div className="flex shrink-0 gap-x-stack-sm">
            <ProjectLinks project={now} />
          </div>
        </div>
        {/* All of them share one space, so the page below stays put when one runs to more lines. */}
        <div className="grid text-pretty text-muted-foreground">
          {items.map((item, i) => (
            <p key={item.id} className={`col-start-1 row-start-1 ${i === at ? "" : "invisible"}`}>
              {item.description}
            </p>
          ))}
        </div>
      </figcaption>
    </figure>
  )
}
