import Image from "next/image"
import { ProjectSlideshow } from "@/components/project-slideshow"
import { EmailButton, PageShell } from "@/components/site-header"
import { projects, resumeHref, socials } from "@/lib/data"
import { SITE } from "@/lib/kitadake/site"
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

function InlineIcon({ src }: { src: string }) {
  return <Image src={src} alt="" width={32} height={32} loading="eager" className="inline-icon" />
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

// The home page is one narrow column : a few lines about me, my links, then the
// featured projects. The mountain sits fixed behind it.
export default function AboutPage() {
  return (
    <PageShell behind={<KitadakeBackground />}>
      <p className="mt-stack-md text-pretty">
        I&rsquo;m a <Hi>mechatronics</Hi> student at{" "}
        <Org icon="/icons/icon_uw_crest.png" href="https://uwaterloo.ca">
          Waterloo
        </Org>{" "}
        passionate about <Hi>building and deploying robots</Hi>.
      </p>
      <p className="mt-stack-md text-pretty">
        Currently I&rsquo;m simulating <Hi>humanoids</Hi> at <Org icon="/icons/icon_wato.jpeg" href="https://watonomous.ca">WATonomous</Org> and leading engineering
        at <Org icon="/icons/logo_ht6.svg" href="https://hackthe6ix.com">Hack the 6ix</Org> <Hi>(2000+ applicants, $50k+ in sponsorships)</Hi>. Previously I
        optimized <Hi>diffusion models</Hi> at <Org icon="/icons/icon_mh.png" href="https://magichour.ai">Magic Hour</Org> <Hi>(YC W24)</Hi> and contributed
        open-source to <Ext href="https://github.com/roboflow/supervision">Supervision</Ext> <Hi>(49k+ stars)</Hi> at <Org icon="/icons/icon_rb.webp" href="https://roboflow.com">Roboflow</Org>. Organized{" "}
        <Org icon="/icons/icon_hc.png" href="https://hackcanada.org">Hack Canada</Org> for <Hi>700+ participants</Hi>.
      </p>
      <nav aria-label="Links" className="mt-stack-lg flex flex-wrap gap-x-stack-md gap-y-stack-xs text-label text-foreground">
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
      <section aria-label="Featured projects" className="mt-stack-lg">
        <ProjectSlideshow items={projects.flatMap((project) => (project.video ? [{ ...project, video: project.video }] : []))} />
      </section>
      {/* Required credit for the mountain's elevation data; wider screens have it beside the sun clock. */}
      <p className="mt-stack-xl text-center text-micro lg:hidden">
        <a href={SITE.credit.href} target="_blank" rel="noreferrer noopener" title={SITE.credit.text} className="hover:text-foreground">
          terrain: 国土地理院
        </a>
      </p>
    </PageShell>
  )
}
