// Project id (lib/data.ts) to its 3D thumbnail, loaded only when needed. See ../kit.ts for how to
// write one.
import type { BuildModel } from "../kit"

export const models: Record<string, () => Promise<{ default: BuildModel }>> = {
  "2sense": () => import("./2sense"),
  macmimicnow: () => import("./macmimicnow"),
  "the-brackey-way": () => import("./the-brackey-way"),
  "hand-sim": () => import("./hand-sim"),
  autochem: () => import("./autochem"),
  "the-matrix": () => import("./the-matrix"),
  mazenav: () => import("./mazenav"),
  pral: () => import("./pral"),
  swing: () => import("./swing"),
}
