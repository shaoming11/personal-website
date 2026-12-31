"use client"

// A dithered 3D picture that moves by itself. Fills its parent, which sets the size; whatever is
// behind it shows through. three.js loads only when this mounts.

import { useEffect, useRef, useState } from "react"
import type { Align, DitherHandle } from "@/lib/dither/engine"

export function DitherModel({ id, label, align = "centre" }: { id: string; label: string; align?: Align }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return
    setFallback(false)
    let alive = true
    let handle: DitherHandle | null = null
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    Promise.all([import("@/lib/dither/engine"), import("@/lib/dither/models")])
      .then(async ([engine, registry]) => {
        const load = registry.models[id]
        if (!load) throw new Error(`no dither model for "${id}"`)
        const { default: build } = await load()
        if (!alive) return
        handle = engine.mountDitherModel(host, canvas, build, { still, align })
        if (!handle) setFallback(true)
      })
      .catch((e) => {
        console.error(e)
        if (alive) setFallback(true)
      })

    return () => {
      alive = false
      handle?.dispose()
    }
  }, [id, align])

  return (
    <div ref={hostRef} role="img" aria-label={`${label}: 3D model`} className="relative size-full overflow-hidden">
      <canvas ref={canvasRef} aria-hidden="true" className={`absolute max-w-none ${fallback ? "hidden" : ""}`} style={{ imageRendering: "pixelated" }} />
      {fallback && <span className="absolute inset-0 flex items-center justify-center text-center text-caption text-muted-foreground">{label}</span>}
    </div>
  )
}
