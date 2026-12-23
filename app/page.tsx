"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { EmailButton } from "@/components/site-header"
import { SnowToggle } from "@/components/snow"
import { featuredProjects, resumeHref, socials, writings, type FeaturedProject } from "@/lib/data"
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

// Both icons are drawn at 16px with a non-scaling stroke, so their lines are the same
// 1.3px whatever viewBox each was drawn in.
const iconProps = {
  "aria-hidden": true,
  className: "size-4",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.3,
} as const

function CodeIcon() {
  return (
    <svg {...iconProps} viewBox="0 0 18 18" strokeLinecap="round" strokeLinejoin="round">
      <path vectorEffect="non-scaling-stroke" d="M6 5 2 9l4 4M12 5l4 4-4 4M10.5 3.5 7.5 14.5" />
    </svg>
  )
}

function ArrowIcon() {
  return (
    <svg {...iconProps} viewBox="0 0 13 13">
      <path vectorEffect="non-scaling-stroke" d="M2.5 10.5 10.5 2.5M4.5 2.5h6v6" />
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

// One project per row: a small 16:9 picture, the title over its blurb, the links at the right.
function ProjectRow({ item }: { item: FeaturedProject }) {
  // The picture links to the writeup when there is one, otherwise the code.
  const href = item.demo ?? item.code
  return (
    <li className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-x-4 py-3 sm:grid-cols-[112px_minmax(0,1fr)_auto] sm:gap-x-5">
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        aria-label={`${item.title} project`}
        className="group/media relative block aspect-video overflow-hidden rounded-[6px] bg-[#d9d9d9] dark:bg-[#2a2a2a]"
      >
        {item.image && (
          <Image
            src={item.image}
            alt=""
            fill
            sizes="112px"
            unoptimized={item.image.endsWith(".gif")}
            className="object-cover"
          />
        )}
        {/* Hover outline that traces round the picture. The stroke is centered on the edge,
            so half is clipped and 1.5px shows. */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-foreground">
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            rx="6"
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="1"
            className="[stroke-dashoffset:1] transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] group-hover/media:[stroke-dashoffset:0] group-focus-visible/media:[stroke-dashoffset:0] motion-reduce:transition-none"
          />
        </svg>
      </a>
      <div className="flex min-w-0 flex-col leading-normal">
        <span className="text-foreground">{item.title}</span>
        <span>{item.description}</span>
      </div>
      <div className="flex gap-0.5">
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
    </li>
  )
}

const heading = "pb-1 font-medium text-foreground"
const headingStyle = { fontSize: fs(18.2), lineHeight: 1.5 }

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// "2026-12-09" -> "Dec 9, 2026"
function longDate(date: string) {
  const [y, m, d] = date.split("-").map(Number)
  return `${months[m - 1]} ${d}, ${y}`
}

// The home page is one narrow column with no bar across the top: the name, a line about me
// and my links, then projects, experience and writing.
export default function AboutPage() {
  const [exp, setExp] = useState(false)

  return (
    <div
      className="min-h-screen bg-background px-gutter text-muted-foreground"
      style={{ fontFamily: "var(--font-hanken), system-ui, -apple-system, sans-serif", fontSize: fs(17), lineHeight: 1.75 }}
    >
      <main className="mx-auto w-full max-w-[600px] pb-28 pt-[clamp(56px,12vh,104px)]">
        <header>
          <h1 className="font-semibold tracking-[-0.01em] text-foreground" style={{ fontSize: fs(32), lineHeight: 1.2 }}>
            Shaoming Wu
          </h1>
          <p className="mt-4 text-pretty" style={{ fontSize: fs(19.3), lineHeight: 1.7 }}>
            I&rsquo;m a <Hi>mechatronics</Hi> student at{" "}
            <Org icon="/icons/icon_uw_crest.png" href="https://uwaterloo.ca">
              Waterloo
            </Org>{" "}
            passionate about <Hi>building and deploying robots</Hi>.
          </p>
          <nav aria-label="Links" className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-foreground" style={{ fontSize: fs(16) }}>
            {socials.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noreferrer noopener">
                <span className="trace-underline trace-rest">{s.label}</span>
              </a>
            ))}
            <EmailButton rest />
            <a href={resumeHref} target="_blank" rel="noreferrer noopener">
              <span className="trace-underline trace-rest">Resume</span>
            </a>
            <SnowToggle />
          </nav>
        </header>

        <section id="projects" aria-label="Selected projects" className="mt-[72px]">
          <h2 className={heading} style={headingStyle}>
            <Link href="/projects">
              <span className="trace-underline">Projects</span>
            </Link>
          </h2>
          <ul>
            {featuredProjects.map((item) => (
              <ProjectRow key={item.id} item={item} />
            ))}
          </ul>
        </section>

        <section
          id="experience"
          aria-label="Experience"
          className="mt-[72px]"
          onMouseEnter={() => setExp(true)}
          onMouseLeave={() => setExp(false)}
        >
          <h2 className={heading} style={headingStyle}>
            <Link href="/experience" onFocus={() => setExp(true)} onBlur={() => setExp(false)}>
              <span className="trace-underline">Experience</span>
            </Link>
          </h2>
          <p className={`mt-4 text-pretty transition-colors duration-300 ${exp ? "text-foreground/80" : "text-muted-foreground"}`}>
            Currently I&rsquo;m optimizing <Hi>diffusion models</Hi> at <Org icon="/icons/icon_mh.png" href="https://magichour.ai">Magic Hour</Org>{" "}
            <Hi>(YC W24)</Hi>, simulating <Hi>humanoids</Hi> at <Org icon="/icons/icon_wato.jpeg" href="https://watonomous.ca">WATonomous</Org>, and leading engineering
            at <Org icon="/icons/icon_ht6.jpeg" href="https://hackthe6ix.com">Hack the 6ix</Org> <Hi>(2000+ applicants, $50k+ in sponsorships)</Hi>. Previously I
            contributed open-source to <Ext href="https://github.com/roboflow/supervision">Supervision</Ext> <Hi>(49k+ stars)</Hi> at <Org icon="/icons/icon_rb.webp" href="https://roboflow.com">Roboflow</Org>. Organized{" "}
            <Org icon="/icons/icon_hc.png" href="https://hackcanada.org">Hack Canada</Org> for <Hi>700+ participants</Hi>.
          </p>
        </section>

        {/* A section here while there are only a few posts; it gets its own page again at about three. */}
        <section id="writings" aria-label="Writing" className="mt-[72px]">
          <h2 className={heading} style={headingStyle}>
            Writing
          </h2>
          <ul>
            {writings.map((w) => (
              <li key={w.href}>
                <Link href={w.href} className="flex items-baseline justify-between gap-5 py-2.5 text-foreground">
                  <span className="trace-underline trace-rest">{w.title}</span>
                  <time dateTime={w.date} className="shrink-0 text-muted-foreground tabular-nums">
                    {longDate(w.date)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}
