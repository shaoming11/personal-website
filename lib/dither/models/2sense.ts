// 2sense: video of a hand in, the 3D hand and the object it holds out. A right hand grips a mug:
// four fingers wrap round the front, the thumb comes up behind, the forearm leaves to the right.
import type { BuildModel, Vec3 } from "../kit"

const MUG = 1.05 // mug radius
const SKIN = { tone: 0.92 }

// a point `r` from the mug's axis; angle 0 faces the viewer, positive goes to the right
const around = (deg: number, r: number, y: number): Vec3 => {
  const a = (deg * Math.PI) / 180
  return [Math.sin(a) * r, y, Math.cos(a) * r]
}
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

const build: BuildModel = (kit) => {
  // the mug: one lathe for wall, rim and inside, a handle away from the hand, and coffee
  const coffee = kit.cylinder(MUG - 0.17, 0.05, { tone: 0.25 })
  coffee.position.y = 0.95
  const handle = kit.torus(0.6, 0.15, { accent: true, arc: Math.PI * 1.1 })
  handle.position.set(...around(-112, MUG - 0.04, 0))
  handle.rotation.y = (158 * Math.PI) / 180 // the ring stands in the plane through the mug's axis
  handle.rotation.z = -Math.PI * 0.55
  const mug = kit.group(
    kit.lathe(
      [
        [0, -1.45], [0.95, -1.45], [MUG, -1.35], [MUG, -1.35], [MUG, 1.18], [MUG, 1.18],
        [MUG - 0.07, 1.26], [MUG - 0.16, 1.18], [MUG - 0.16, 1.18], [MUG - 0.16, -1.2], [MUG - 0.16, -1.2], [0, -1.2],
      ],
      { accent: true },
    ),
    coffee,
    handle,
  )

  // fingers, index at the top: [height, thickness, angle of the fingertip]
  const spec: [number, number, number][] = [
    [0.62, 0.215, -12],
    [0.04, 0.225, -22],
    [-0.54, 0.21, -12],
    [-1.08, 0.18, 6],
  ]
  const wrist: Vec3 = around(112, 1.75, -0.75)
  const palm = kit.group()
  const joints = spec.map(([y, r, tip]) => {
    const reach = MUG + r * 0.9
    const start = 84
    const step = (start - tip) / 3
    const pts = [0, 1, 2, 3].map((i) => around(start - step * i, reach + (i === 0 ? 0.12 : i === 3 ? -0.04 : 0.07), y))
    // one group per joint, so each can open about the mug's axis
    const groups = [kit.group(), kit.group(), kit.group()]
    groups[0].position.set(...pts[0])
    groups[1].position.set(...sub(pts[1], pts[0]))
    groups[2].position.set(...sub(pts[2], pts[1]))
    groups.forEach((g, i) => {
      g.add(kit.capsule([0, 0, 0], sub(pts[i + 1], pts[i]), r * (1.04 - i * 0.07), { ...SKIN, radiusEnd: r * (0.97 - i * 0.07) }))
      if (i) groups[i - 1].add(g)
    })
    // the palm behind each finger, narrowing to the wrist
    palm.add(kit.capsule([wrist[0], wrist[1] + y * 0.3, wrist[2]], pts[0], 0.33, { ...SKIN, radiusEnd: r * 1.12 }))
    return groups
  })
  palm.add(kit.capsule([wrist[0], wrist[1] - 0.25, wrist[2]], around(100, 1.38, 0.2), 0.34, SKIN))

  // thumb: from the heel of the hand, up behind the mug, its tip over the rim
  const thumbA: Vec3 = around(128, 1.55, -0.15)
  const thumbB: Vec3 = around(150, 1.36, 0.8)
  const thumbC: Vec3 = around(178, 1.16, 1.33)
  const thumbTip = kit.group(kit.capsule([0, 0, 0], sub(thumbC, thumbB), 0.27, { ...SKIN, radiusEnd: 0.22 }))
  thumbTip.position.set(...thumbB)
  const thumb = kit.group(kit.capsule(wrist, thumbA, 0.44, { ...SKIN, radiusEnd: 0.34 }), kit.capsule(thumbA, thumbB, 0.32, { ...SKIN, radiusEnd: 0.27 }), thumbTip)

  const elbow: Vec3 = [wrist[0] + 0.95, wrist[1] - 0.9, wrist[2] - 0.25]
  const arm = kit.capsule(wrist, elbow, 0.46, { ...SKIN, radiusEnd: 0.54 })

  const all = kit.group(mug, palm, thumb, arm, ...joints.map((g) => g[0]))

  return {
    root: all,
    view: { yaw: -0.12, pitch: 0.36, sway: 0.22 },
    tick: (t, { play }) => {
      // the fingers let go and take hold again, one by one
      joints.forEach((g, i) => {
        const rest = Math.max(0, Math.sin(t * 1.4 - i * 0.8)) * 0.035
        const lift = play * Math.max(0, Math.sin(t * 4.2 - i * 0.9))
        g[0].rotation.y = rest + lift * 0.14
        g[1].rotation.y = rest + lift * 0.2
        g[2].rotation.y = rest + lift * 0.24
      })
      thumbTip.rotation.x = play * Math.sin(t * 4.2) * 0.12
      all.position.y = Math.sin(t * 0.9) * 0.02 + play * 0.08
      all.rotation.z = play * Math.sin(t * 2.1) * 0.05
    },
  }
}

export default build
