"use client"

import { DitherModel } from "@/components/dither-model"
import { openProject, ProjectLinks } from "@/components/project-links"
import { Tile } from "@/components/tile"
import type { ProjectItem } from "@/lib/data"

// A project in a grid: its moving 3D picture, with the text underneath.
export function ProjectTile({ project }: { project: ProjectItem }) {
  const open = openProject(project)
  return (
    <Tile
      picture={
        <div className={`absolute inset-0 ${open ? "cursor-pointer" : ""}`} onClick={open}>
          <DitherModel id={project.id} label={project.title} />
        </div>
      }
      title={<strong>{project.title}</strong>}
      aside={<ProjectLinks project={project} />}
      blurb={project.description}
    />
  )
}
