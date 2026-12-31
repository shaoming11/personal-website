import { PageShell } from "@/components/site-header"

// Projects, Experience and Writing share this shell so the header stays mounted when switching
// between them; only the content below swaps.
export default function SectionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PageShell>
      <div className="mt-stack-lg">{children}</div>
    </PageShell>
  )
}
