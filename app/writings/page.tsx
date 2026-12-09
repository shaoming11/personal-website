import type { Metadata } from "next"
import Link from "next/link"
import { BackLink, PageShell } from "@/components/site-header"
import { writings, type Writing } from "@/lib/data"
import { fs } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Writings · Shaoming Wu",
}

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

// "2026-12-09" -> "dec 9"
function shortDate(date: string) {
  const [, m, d] = date.split("-").map(Number)
  return `${months[m - 1]} ${d}`
}

function byYear(items: Writing[]) {
  const groups = new Map<string, Writing[]>()
  for (const w of items) {
    const y = w.date.slice(0, 4)
    groups.set(y, [...(groups.get(y) ?? []), w])
  }
  return [...groups.entries()]
}

export default function WritingsPage() {
  return (
    <PageShell nav={<BackLink />}>
      <div className="mt-stack-sm max-w-[720px]" style={{ fontSize: fs(16), lineHeight: 1.6 }}>
        {byYear(writings).map(([year, items]) => (
          <section key={year} aria-label={year} className="grid grid-cols-[4.5rem_1fr] border-t border-border first:border-t-0">
            <h2 className="pt-stack-md text-muted-foreground tabular-nums">{year}</h2>
            <ul>
              {items.map((w) => {
                const external = w.href.startsWith("http")
                return (
                  <li key={w.href} className="border-t border-border first:border-t-0">
                    <Link
                      href={w.href}
                      target={external ? "_blank" : undefined}
                      rel={external ? "noreferrer noopener" : undefined}
                      className="flex items-baseline justify-between gap-stack-md py-stack-md text-foreground"
                    >
                      <span className="trace-underline">{w.title}</span>
                      <time dateTime={w.date} className="shrink-0 text-muted-foreground tabular-nums">
                        {shortDate(w.date)}
                      </time>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </PageShell>
  )
}
