import Image from "next/image"
import Link from "next/link"
import { ProjectSlideshow } from "@/components/project-slideshow"
import { EmailButton } from "@/components/site-header"
import { projects, resumeHref, socials } from "@/lib/data"
import { SITE } from "@/lib/kitadake/site"
import { fs } from "@/lib/utils"
import { KitadakeBackground } from "@/components/kitadake-background"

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
  return <Image src={src} alt="" width={32} height={32} loading="eager" className="mr-[0.35em] inline-block size-[1.05em] rounded-[3px] object-cover align-[-0.17em]" />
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

const slides = projects.flatMap((p) => (p.video ? [{ ...p, video: p.video }] : []))

const pages = [
  { label: "Projects", href: "/projects" },
  { label: "Experience", href: "/experience" },
  { label: "Writing", href: "/writings" },
]

// The home page is one narrow column that fits about one screen: my name and the pages, a few
// lines about me, my links, then a slideshow of projects.
export default function AboutPage() {
  return (
    <div
      className="min-h-screen bg-background px-gutter text-muted-foreground"
      style={{ fontFamily: "var(--font-hanken), system-ui, -apple-system, sans-serif", fontSize: fs(17), lineHeight: 1.75 }}
    >
      {/* the mountain sits fixed behind the column */}
      <KitadakeBackground />
      <main className="relative z-[1] mx-auto w-full max-w-[600px] pb-20 pt-[clamp(48px,10vh,88px)]">
        <header className="flex flex-wrap items-baseline justify-between gap-x-7 gap-y-1.5">
          <h1 className="font-semibold tracking-[-0.01em] text-foreground" style={{ fontSize: fs(32), lineHeight: 1.2 }}>
            Shaoming Wu
          </h1>
          <nav aria-label="Pages" className="flex gap-5">
            {pages.map((page) => (
              <Link key={page.href} href={page.href} className="hover:text-foreground">
                <span className="trace-underline">{page.label}</span>
              </Link>
            ))}
          </nav>
        </header>
        <p className="mt-5 text-pretty">
          I&rsquo;m a <Hi>mechatronics</Hi> student at{" "}
          <Org icon="/icons/icon_uw_crest.png" href="https://uwaterloo.ca">
            Waterloo
          </Org>{" "}
          passionate about <Hi>building and deploying robots</Hi>.
        </p>
        <p className="mt-4 text-pretty">
          Currently I&rsquo;m simulating <Hi>humanoids</Hi> at <Org icon="/icons/icon_wato.jpeg" href="https://watonomous.ca">WATonomous</Org> and leading engineering
          at <Org icon="/icons/icon_ht6.jpeg" href="https://hackthe6ix.com">Hack the 6ix</Org> <Hi>(2000+ applicants, $50k+ in sponsorships)</Hi>. Previously I
          optimized <Hi>diffusion models</Hi> at <Org icon="/icons/icon_mh.png" href="https://magichour.ai">Magic Hour</Org> <Hi>(YC W24)</Hi> and contributed
          open-source to <Ext href="https://github.com/roboflow/supervision">Supervision</Ext> <Hi>(49k+ stars)</Hi> at <Org icon="/icons/icon_rb.webp" href="https://roboflow.com">Roboflow</Org>. Organized{" "}
          <Org icon="/icons/icon_hc.png" href="https://hackcanada.org">Hack Canada</Org> for <Hi>700+ participants</Hi>.
        </p>
        <nav aria-label="Links" className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-foreground" style={{ fontSize: fs(16) }}>
          {socials.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noreferrer noopener">
              <span className="trace-underline trace-rest">{s.label}</span>
            </a>
          ))}
          <EmailButton rest />
          <a href={resumeHref} target="_blank" rel="noreferrer noopener">
            <span className="trace-underline trace-rest">Resume</span>
          </a>
        </nav>
        <div className="mt-6">
          <ProjectSlideshow items={slides} />
        </div>
        {/* Required credit for the mountain's elevation data; wider screens have it beside the sun clock. */}
        <p className="mt-10 text-center lg:hidden" style={{ fontSize: fs(12.5) }}>
          <a href={SITE.credit.href} target="_blank" rel="noreferrer noopener" title={SITE.credit.text} className="hover:text-foreground">
            terrain: 国土地理院
          </a>
        </p>
      </main>
    </div>
  )
}
