import { LinkIcon, type LinkKind } from "@/components/icons"
import type { ProjectItem } from "@/lib/data"

const blank = (href: string) => href.startsWith("http")

function linksOf(project: ProjectItem) {
  return (
    [
      { label: "Write-up", href: project.writeup },
      { label: "Code", href: project.github },
      { label: "Devpost", href: project.demo },
    ] satisfies { label: LinkKind; href?: string }[]
  ).flatMap(({ label, href }) => (href ? [{ label, href }] : []))
}

// A project's links as icons, for the end of its title's line.
export function ProjectLinks({ project }: { project: ProjectItem }) {
  return linksOf(project).map(({ label, href }) => (
    <a key={label} href={href} aria-label={`${project.title}: ${label}`} title={label} className="tap-area text-muted-foreground hover:text-foreground" {...(blank(href) && { target: "_blank", rel: "noreferrer noopener" })}>
      <LinkIcon kind={label} />
    </a>
  ))
}

// Makes a project's picture open its first link. The icons do the same for keyboards and screen readers.
export function openProject(project: ProjectItem) {
  const main = linksOf(project)[0]?.href
  return main ? () => window.open(main, blank(main) ? "_blank" : "_self", "noopener,noreferrer") : undefined
}
