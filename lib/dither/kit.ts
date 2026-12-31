// Building blocks for the dithered 3D thumbnails.
//
// HOW TO WRITE A MODEL (lib/dither/models/<project-id>.ts)
//
//   import type { BuildModel } from "../kit"
//   const build: BuildModel = (kit) => {
//     const lid = kit.box(2, 0.2, 1.4, { tone: 0.5 })
//     lid.position.y = 0.6
//     return {
//       root: kit.group(kit.box(2, 1, 1.4), lid),
//       view: { yaw: -0.6, pitch: 0.4 },
//       tick: (t, { play }) => { lid.position.y = 0.6 + play * 0.4 + Math.sin(t) * 0.02 },
//     }
//   }
//   export default build
//
// Then make sure models/index.ts has `"<project-id>": () => import("./<project-id>")`.
// models/2sense.ts is the worked example.
//
// Rules
// - Do not import three. Everything comes from `kit`; if a shape is missing, add a helper here.
//   (`import type` from "three" is fine for annotations.)
// - Axes: +x right, +y up, +z toward the viewer at yaw 0. Units are arbitrary: the engine centres
//   the model and fits it to the tile, so only proportions matter.
// - Helpers return an Object3D that is not attached yet. Set .position / .rotation / .scale and put
//   it in a kit.group(). Meshes only: no lines, points, sprites, lights, cameras or textures.
// - Colour is only `tone` (how pale the material is, 0..1) and `accent` (the warm one). Use accent
//   for one thing, the subject of the project. Neighbouring parts need tones about 0.25 apart to
//   read as different.
// - The picture is small: a tile is about 144 x 108 dots. A feature thinner than 1/25 of the model
//   disappears. Lines are drawn automatically where depth jumps or faces meet at more than about
//   65 degrees, so leave a gap or a step between parts you want to see apart. Keep it to a few
//   big, chunky parts. Flat-topped things need a view from above (pitch) to read.
// - `tick(t, { play })` sets the pose from its arguments alone (no accumulating, no Math.random):
//   t is seconds, play is 1. With reduced motion the still picture is tick(0, { play: 0 }) instead,
//   so that must look good. The engine already sways the whole model; only move parts, doing the
//   one thing the project does, over and over. The camera is fitted to everything it does in the
//   first 14 seconds, so a big swing makes the whole model smaller.
// - The engine disposes geometry and materials.

import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  GLSL3,
  Group,
  LatheGeometry,
  Mesh,
  NoBlending,
  Object3D,
  Quaternion,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"

export type Vec3 = [number, number, number]

export type Look = {
  tone?: number // 0 dark material .. 1 white; default 0.7
  accent?: boolean // drawn in the warm accent colour
}

export type DitherModel = {
  root: Object3D
  view?: {
    yaw?: number // radians the model is turned at rest; positive turns its front to the right. default -0.5
    pitch?: number // radians looked down from above; default 0.35
    sway?: number // radians of the slow idle turn either way; default 0.3
  }
  tick?: (t: number, s: { play: number }) => void
}

export type BuildModel = (kit: Kit) => DitherModel

export type Chain = {
  root: Group // at the first joint
  joints: Group[] // rotate these; joints[i + 1] is a child of joints[i]
  tip: Group // at the far end of the last segment
}

const VERT = /* glsl */ `
out vec3 vN;
void main() {
  vec3 p = position;
  vec3 n = normal;
  #ifdef USE_INSTANCING
    p = (instanceMatrix * vec4(p, 1.0)).xyz;
    n = mat3(instanceMatrix) * n;
  #endif
  vN = normalize(normalMatrix * n);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`
// the picture is made later from this: view normal, material tone, accent flag
const FRAG = /* glsl */ `
precision highp float;
uniform float tone, accent;
in vec3 vN;
out vec4 outColor;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  outColor = vec4(n.xy * 0.5 + 0.5, tone, accent > 0.5 ? 1.0 : 0.5);
}
`

export function createKit() {
  const materials = new Map<string, ShaderMaterial>()

  function material({ tone = 0.7, accent = false }: Look = {}) {
    const key = `${tone}|${accent}`
    let m = materials.get(key)
    if (!m) {
      m = new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { tone: { value: tone }, accent: { value: accent ? 1 : 0 } },
        side: DoubleSide,
        blending: NoBlending,
      })
      materials.set(key, m)
    }
    return m
  }
  const mesh = (g: BufferGeometry, look?: Look) => new Mesh(g, material(look))
  const v = (p: Vec3) => new Vector3(...p)

  function group(...children: Object3D[]) {
    const g = new Group()
    if (children.length) g.add(...children)
    return g
  }

  // A box centred on the origin; bevel rounds its edges (0 keeps them sharp).
  function box(w: number, h: number, d: number, o: Look & { bevel?: number } = {}) {
    const bevel = Math.min(o.bevel ?? Math.min(w, h, d) * 0.12, Math.min(w, h, d) / 2.01)
    return mesh(new RoundedBoxGeometry(w, h, d, bevel > 0 ? 3 : 1, Math.max(bevel, 1e-4)), o)
  }

  // Upright (along y), centred. `open` leaves the ends off. 12 segments or fewer are flat-faced, each face
  // shaded on its own (`segments: 6` gives a hex prism; a line is only drawn where faces meet at over
  // 65 degrees, so `segments: 4` gets them and 6 does not).
  function cylinder(radius: number, height: number, o: Look & { topRadius?: number; segments?: number; open?: boolean } = {}) {
    const segments = o.segments ?? 40
    let g: BufferGeometry = new CylinderGeometry(o.topRadius ?? radius, radius, height, segments, 1, o.open ?? false)
    if (segments <= 12) {
      g = g.toNonIndexed()
      g.computeVertexNormals()
    }
    return mesh(g, o)
  }

  function sphere(radius: number, o: Look = {}) {
    return mesh(new SphereGeometry(radius, 28, 20), o)
  }

  // Ring in the x-y plane, centred; arc is radians, starting on +x and going toward +y.
  function torus(radius: number, thickness: number, o: Look & { arc?: number } = {}) {
    return mesh(new TorusGeometry(radius, thickness, 14, 48, o.arc ?? Math.PI * 2), o)
  }

  // A profile of [radius, y] points spun round the y axis. List them bottom to top for the outside.
  // Repeat a point to keep a corner sharp.
  function lathe(profile: [number, number][], o: Look & { segments?: number } = {}) {
    const pts = profile.map(([r, y]) => new Vector2(r, y))
    return mesh(new LatheGeometry(pts, o.segments ?? 48), o)
  }

  // A round-ended rod from a to b; radiusEnd tapers it. (It sets the mesh's position and rotation.)
  function capsule(a: Vec3, b: Vec3, radius: number, o: Look & { radiusEnd?: number } = {}) {
    const r0 = radius
    const r1 = o.radiusEnd ?? radius
    const dir = v(b).sub(v(a))
    const len = dir.length()
    // the side is tangent to both end spheres
    const slope = Math.asin(Math.max(-0.99, Math.min(0.99, (r0 - r1) / Math.max(len, 1e-6))))
    const pts: Vector2[] = []
    const N = 8
    for (let i = 0; i <= N; i++) {
      const t = -Math.PI / 2 + ((slope + Math.PI / 2) * i) / N
      pts.push(new Vector2(Math.max(0, r0 * Math.cos(t)), r0 * Math.sin(t)))
    }
    for (let i = 0; i <= N; i++) {
      const t = slope + ((Math.PI / 2 - slope) * i) / N
      pts.push(new Vector2(Math.max(0, r1 * Math.cos(t)), len + r1 * Math.sin(t)))
    }
    const m = mesh(new LatheGeometry(pts, 24), o)
    m.position.set(...a)
    if (len > 1e-6) m.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()))
    return m
  }

  // A smooth pipe or cable through the points, with rounded ends.
  function tube(points: Vec3[], radius: number, o: Look = {}) {
    const curve = new CatmullRomCurve3(points.map(v))
    const body = mesh(new TubeGeometry(curve, Math.max(16, points.length * 16), radius, 16, false), o)
    const ends = [points[0], points[points.length - 1]].map((p) => {
      const s = sphere(radius, o)
      s.position.set(...p)
      return s
    })
    return group(body, ...ends)
  }

  // A flat outline of [x, y] points (no holes) pushed out to `depth` along z, centred in z.
  function extrude(points: [number, number][], depth: number, o: Look & { bevel?: number } = {}) {
    const bevel = o.bevel ?? 0
    const g = new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), {
      depth: Math.max(1e-4, depth - 2 * bevel),
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    })
    g.translate(0, 0, -depth / 2 + bevel)
    return mesh(g, o)
  }

  // Jointed limb (finger, robot arm, leg): segments laid end to end along +y, one group per joint.
  // Bend it with joints[i].rotation; aim it with root.rotation or root.quaternion.
  function chain(lengths: number[], radius: number, o: Look & { radiusEnd?: number } = {}): Chain {
    const r1 = o.radiusEnd ?? radius
    const at = (i: number) => radius + (r1 - radius) * (i / lengths.length)
    const root = new Group()
    const joints: Group[] = []
    let parent: Group = root
    lengths.forEach((len, i) => {
      const joint = new Group()
      if (i > 0) joint.position.y = lengths[i - 1]
      joint.add(capsule([0, 0, 0], [0, len, 0], at(i), { ...o, radiusEnd: at(i + 1) }))
      parent.add(joint)
      joints.push(joint)
      parent = joint
    })
    const tip = new Group()
    tip.position.y = lengths[lengths.length - 1]
    parent.add(tip)
    return { root, joints, tip }
  }

  return { group, box, cylinder, sphere, torus, lathe, capsule, tube, extrude, chain }
}

export type Kit = ReturnType<typeof createKit>
