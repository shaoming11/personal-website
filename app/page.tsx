"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { PageShell } from "@/components/site-header"
import { featuredProjects, resumeHref, writings, type FeaturedProject } from "@/lib/data"
import { fs } from "@/lib/utils"

function Hi({ children }: { children: React.ReactNode }) {
  return <span className="text-foreground">{children}</span>
}

const inlineLink = "text-foreground"

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={inlineLink}>
      <span className="trace-underline trace-rest">{children}</span>
    </a>
  )
}

// Inline logo sized in em so it tracks the text scale.
function InlineIcon({ src }: { src: string }) {
  return <Image src={src} alt="" width={32} height={32} className="mr-[0.35em] inline-block size-[1.05em] rounded-[3px] object-cover align-[-0.17em]" />
}

// Company name with its logo inline.
function Org({ icon, href, children }: { icon: string; href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={`whitespace-nowrap ${inlineLink}`}>
      <InlineIcon src={icon} />
      <span className="trace-underline trace-rest">{children}</span>
    </a>
  )
}

function CodeIcon() {
  return (
    <svg aria-hidden="true" style={{ width: fs(18), height: fs(18) }} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 5 2 9l4 4M12 5l4 4-4 4M10.5 3.5 7.5 14.5" />
    </svg>
  )
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" style={{ width: fs(14), height: fs(14) }} viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.3">
      <path d="M2.5 10.5 10.5 2.5M4.5 2.5h6v6" />
    </svg>
  )
}

function IconLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={label}
      className="flex size-8 items-center justify-center text-foreground hover:opacity-60"
    >
      {children}
    </a>
  )
}

function ProjectTile({ item }: { item: FeaturedProject }) {
  // Media links to the writeup when there is one, otherwise the code.
  const href = item.demo ?? item.code
  return (
    <article className="group flex flex-col gap-stack-sm">
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        aria-label={`${item.title} project`}
        className="group/media relative block aspect-video overflow-hidden bg-[#d9d9d9] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:bg-[#cdcdcd] group-focus-within:bg-[#cdcdcd] dark:bg-[#2a2a2a] dark:group-hover:bg-[#333] dark:group-focus-within:bg-[#333]">
        {item.image && (
          <Image
            src={item.image}
            alt={`${item.title} preview`}
            fill
            sizes="(min-width: 1020px) 320px, 100vw"
            unoptimized={item.image.endsWith(".gif")}
            className="object-cover"
          />
        )}
        {/* Hover outline that traces clockwise from the top-left corner. The stroke is
            centered on the edge, so half is clipped and 2px shows. */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-foreground">
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeDasharray="1"
            className="[stroke-dashoffset:1] transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] group-hover/media:[stroke-dashoffset:0] group-focus-visible/media:[stroke-dashoffset:0] motion-reduce:transition-none"
          />
        </svg>
      </a>
      <div className="flex flex-col">
        <div className="flex items-center justify-between gap-stack-xs">
          <span className="text-foreground">{item.title}</span>
          <div className="-mr-2 flex gap-0.5">
            {item.code && (
              <IconLink href={item.code} label={`${item.title} code`}>
                <CodeIcon />
              </IconLink>
            )}
            {item.demo && (
              <IconLink href={item.demo} label={`${item.title} demo`}>
                <ArrowIcon />
              </IconLink>
            )}
          </div>
        </div>
        <span>{item.description}</span>
      </div>
    </article>
  )
}

const headingLink = "block w-fit text-foreground"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// "2026-12-09" -> "Dec 9, 2026"
function longDate(date: string) {
  const [y, m, d] = date.split("-").map(Number)
  return `${months[m - 1]} ${d}, ${y}`
}

export default function AboutPage() {
  const [exp, setExp] = useState(false)

  return (
    <PageShell mainClassName="mt-page text-muted-foreground">
      <p className="text-pretty">
        I&rsquo;m a <Hi>mechatronics</Hi> student at{" "}
        <Org icon="/icons/icon_uw_crest.png" href="https://uwaterloo.ca">
          Waterloo
        </Org>{" "}
        passionate about <Hi>building and deploying robots</Hi>.
      </p>

      <section
        aria-label="Selected projects"
        className="mt-stack-lg"
      >
        <Link
          href="/projects"
          className={headingLink}
          style={{ fontSize: fs(16), lineHeight: 2 }}
        >
          <span className="trace-underline trace-rest">Projects</span>
        </Link>
        <div
          className="mt-stack-xs grid grid-cols-1 gap-x-stack-lg gap-y-stack-xl lg:grid-cols-3"
          style={{ fontSize: fs(16), lineHeight: 1.8 }}
        >
          {featuredProjects.map((item) => (
            <ProjectTile key={item.id} item={item} />
          ))}
        </div>
      </section>

      <section
        aria-label="Experience"
        className="mt-stack-lg"
        onMouseEnter={() => setExp(true)}
        onMouseLeave={() => setExp(false)}
      >
        <Link
          href="/experience"
          className={headingLink}
          style={{ fontSize: fs(16), lineHeight: 2 }}
          onFocus={() => setExp(true)}
          onBlur={() => setExp(false)}
        >
          <span className="trace-underline trace-rest">Experience</span>
        </Link>
        <p className={`text-pretty transition-colors duration-300 ${exp ? "text-foreground/80" : "text-muted-foreground"}`}>
          Currently I&rsquo;m optimizing <Hi>diffusion models</Hi> at <Org icon="/icons/icon_mh.png" href="https://magichour.ai">Magic Hour</Org>{" "}
          <Hi>(YC W24)</Hi>, simulating <Hi>humanoids</Hi> at <Org icon="/icons/icon_wato.jpeg" href="https://watonomous.ca">WATonomous</Org>, and leading engineering
          at <Org icon="/icons/icon_ht6.jpeg" href="https://hackthe6ix.com">Hack the 6ix</Org> <Hi>(2000+ applicants, $50k+ in sponsorships)</Hi>. Previously I
          contributed open-source to <Ext href="https://github.com/roboflow/supervision">Supervision</Ext> <Hi>(49k+ stars)</Hi> at <Org icon="/icons/icon_rb.webp" href="https://roboflow.com">Roboflow</Org>. Organized{" "}
          <Org icon="/icons/icon_hc.png" href="https://hackcanada.org">Hack Canada</Org> for <Hi>700+ participants</Hi>.
        </p>
      </section>

      {/* A section here while there are only a few posts; it gets its own page again at about three. */}
      <section id="writings" aria-label="Writings" className="mt-stack-lg">
        <h2 className="text-foreground" style={{ fontSize: fs(16), lineHeight: 2 }}>
          Writings
        </h2>
        <ul>
          {writings.map((w) => (
            <li key={w.href}>
              <Link href={w.href} className="flex items-baseline justify-between gap-stack-md text-foreground">
                <span className="trace-underline trace-rest">{w.title}</span>
                <time dateTime={w.date} className="shrink-0 text-muted-foreground tabular-nums">
                  {longDate(w.date)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <nav aria-label="Pages" className="mt-stack-lg flex flex-wrap gap-x-stack-md">
        <a href={resumeHref} target="_blank" rel="noreferrer noopener" className="text-foreground">
          <span className="trace-underline trace-rest">Resume</span>
        </a>
      </nav>
    </PageShell>
  )
}
