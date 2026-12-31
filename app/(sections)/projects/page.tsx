import type { Metadata } from "next"
import { ProjectTile } from "@/components/project-tile"
import { projects } from "@/lib/data"

export const metadata: Metadata = {
  title: "Projects · Shaoming Wu",
}

export default function ProjectsPage() {
  return (
    <div className="tile-grid">
      {projects.map((project) => (
        <ProjectTile key={project.id} project={project} />
      ))}
    </div>
  )
}
