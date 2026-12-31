import type { ReactNode } from "react"

// The one card the site uses: a picture, a title with something small beside it, a line underneath.
// Put them in a .tile-grid.
export function Tile({ picture, title, aside, blurb }: { picture: ReactNode; title: ReactNode; aside?: ReactNode; blurb: string }) {
  return (
    <article className="flex min-w-0 flex-col gap-stack-sm text-label">
      <div className="relative aspect-tile w-full overflow-hidden bg-background">{picture}</div>
      <div className="flex flex-col gap-stack-2xs">
        <div className="flex items-baseline justify-between gap-x-stack-sm text-foreground">
          <h2 className="min-w-0">{title}</h2>
          {aside && <div className="flex shrink-0 gap-x-stack-sm">{aside}</div>}
        </div>
        <p className="text-pretty text-muted-foreground">{blurb}</p>
      </div>
    </article>
  )
}
