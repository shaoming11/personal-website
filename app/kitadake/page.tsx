"use client"

// Preview of the Kitadake background behind a stand-in for the home page column.
// ?bare=1 shows the background alone, ?theme=dark|light forces a theme, ?palette=mono|warm
// picks the colours, ?t=40 holds the mist at that second, ?hour=18 fixes the time of day.

import { useEffect, useState } from "react"
import { KitadakeBackground } from "@/components/kitadake-background"
import type { Palette } from "@/lib/kitadake/engine"
import { SITE } from "@/lib/kitadake/site"

const rows = ["Project one", "Project two", "Project three", "Project four"]

export default function KitadakePreview() {
  const [bare, setBare] = useState(false)
  const [palette, setPalette] = useState<Palette>("warm")
  const [freeze, setFreeze] = useState<number | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [hour, setHour] = useState<number | undefined>(undefined)

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setBare(q.get("bare") === "1")
    if (q.get("palette") === "mono") setPalette("mono")
    if (q.get("t")) setFreeze(Number(q.get("t")))
    if (q.get("hour")) setHour(Number(q.get("hour")))
    const theme = q.get("theme")
    if (theme === "dark" || theme === "light") {
      document.documentElement.classList.remove("dark", "light")
      document.documentElement.classList.add(theme)
    }
    setReady(true)
  }, [])

  const flip = () => {
    const el = document.documentElement
    const dark = el.classList.contains("dark")
    el.classList.remove("dark", "light")
    el.classList.add(dark ? "light" : "dark")
  }

  if (!ready) return null
  return (
    <>
      <KitadakeBackground palette={palette} freezeAt={freeze} hour={hour} className={bare ? "z-[2147483647] bg-background" : ""} />
      {bare && <style>{"nextjs-portal{display:none}"}</style>}
      {!bare && (
        <main className="relative z-[1] mx-auto w-full max-w-[600px] px-5 pt-24 pb-40 text-muted-foreground sm:px-0" style={{ fontSize: 16, lineHeight: 1.7 }}>
          <p className="text-pretty">
            <span className="text-foreground">Kitadake background preview.</span> The view from the bench yard of Kata-no-koya, 3,010 m, toward Mount Fuji {SITE.fuji.distanceKm} km away at
            bearing {SITE.fuji.azimuth}°. This column stands in for the home page text.
          </p>
          <div className="mt-6 flex gap-5 text-foreground">
            <button type="button" onClick={flip} className="cursor-pointer underline underline-offset-4">
              light / dark
            </button>
            <button type="button" onClick={() => setPalette((p) => (p === "warm" ? "mono" : "warm"))} className="cursor-pointer underline underline-offset-4">
              {palette === "warm" ? "warm sun" : "1-bit"}
            </button>
          </div>
          {[0, 1, 2].map((s) => (
            <section key={s} className="mt-10">
              <h2 className="pb-1 font-medium text-foreground">Section {s + 1}</h2>
              <ul>
                {rows.map((r) => (
                  <li key={r} className="grid grid-cols-[112px_minmax(0,1fr)] items-center gap-x-5 py-3">
                    <div className="aspect-video rounded-[6px] bg-[#d9d9d9] dark:bg-[#2a2a2a]" />
                    <div className="flex flex-col leading-normal">
                      <span className="text-foreground">{r}</span>
                      <span>A line of description that sits over the mountain.</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="mt-12 text-sm">
            <a href={SITE.credit.href} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4">
              {SITE.credit.text}
            </a>
          </p>
        </main>
      )}
    </>
  )
}
