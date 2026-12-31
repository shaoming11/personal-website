"use client"

import { useState } from "react"
import { DitherLogo } from "@/components/dither-logo"
import { Tile } from "@/components/tile"
import { experience, type ExperienceCategory } from "@/lib/data"

type Filter = "all" | ExperienceCategory

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "work", label: "Work" },
  { id: "community", label: "Community" },
]

export default function ExperiencePage() {
  const [filter, setFilter] = useState<Filter>("all")
  const visible = experience.filter((item) => filter === "all" || item.category === filter)

  return (
    <>
      <div role="group" aria-label="Filter experience" className="flex flex-wrap gap-x-stack-md text-label">
        {filters.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            aria-pressed={filter === id}
            className={`min-h-tap cursor-pointer ${filter === id ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <span className={`trace-underline ${filter === id ? "trace-on" : ""}`}>{label}</span>
          </button>
        ))}
      </div>
      <div className="tile-grid mt-stack-sm">
        {visible.map((item) => {
          const href = item.github || item.demo
          const title = (
            <>
              {item.role} at <strong>{item.company}</strong>
            </>
          )
          return (
            <Tile
              key={item.id}
              picture={<DitherLogo src={item.logo} label={`${item.company} logo`} />}
              title={
                href ? (
                  <a href={href} target="_blank" rel="noreferrer noopener">
                    <span className="trace-underline trace-rest">{title}</span>
                  </a>
                ) : (
                  title
                )
              }
              blurb={item.description}
            />
          )
        })}
      </div>
    </>
  )
}
