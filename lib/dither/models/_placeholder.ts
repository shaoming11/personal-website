// Stands in until a project's own model is written.
import type { BuildModel } from "../kit"

const placeholder: BuildModel = (kit) => {
  const ring = kit.torus(1.15, 0.12, { accent: true })
  const block = kit.box(1.1, 1.1, 1.1, { tone: 0.65 })
  return {
    root: kit.group(block, ring),
    tick: (t, { play }) => {
      ring.rotation.set(1.3 + Math.sin(t * 0.7) * 0.15, play * Math.sin(t * 2) * 0.5, 0)
      block.rotation.y = 0.3 + play * Math.sin(t * 2)
    },
  }
}

export default placeholder
