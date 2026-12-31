// Hand Sim: a robot hand reaches down over a bottle and unscrews its cap. Four fingers come down on
// the left and round the back, the thumb on the right, and the front stays open to show the cap.
// The origin is the middle of the cap.
import type { Object3D } from "three"
import type { BuildModel, Vec3 } from "../kit"

const CAP = 0.95 // cap radius
const SHELL = { tone: 0.95 }
const JOINT = { tone: 0.25 }

const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const span = (a: Vec3, b: Vec3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
// stand a part made along +y at `from`, pointing to `to`
function aim(o: Object3D, from: Vec3, to: Vec3) {
  const up = o.position.clone().set(0, 1, 0)
  o.position.set(...from)
  o.quaternion.setFromUnitVectors(up, o.position.clone().set(...unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]])))
}
// degrees round the bottle: 0 faces the viewer, positive goes to the right
const around = (deg: number, r: number, y: number): Vec3 => {
  const a = (deg * Math.PI) / 180
  return [Math.sin(a) * r, y, Math.cos(a) * r]
}

const build: BuildModel = (kit) => {
  const bottle = kit.group(
    kit.lathe(
      [
        [0, -2.5], [1.2, -2.5], [1.35, -2.35], [1.35, -2.35], [1.35, -1.6], [1.25, -1.25], [0.95, -0.98],
        [0.62, -0.85], [0.62, -0.85], [0.62, 0.2], [0.62, 0.2], [0, 0.2],
      ],
      { tone: 0.6 },
    ),
  )

  const cap = kit.group(kit.cylinder(CAP, 0.8, { accent: true, tone: 0.9 }))
  for (let i = 0; i < 9; i++) {
    const rib = kit.box(0.2, 0.7, 0.2, { accent: true, tone: 0.9, bevel: 0.03 })
    rib.position.set(...around(i * 40, CAP + 0.02, -0.03))
    rib.rotation.y = (i * 40 * Math.PI) / 180
    cap.add(rib)
  }

  // the palm lies flat above the cap, the forearm leaves up and to the right
  const palm = kit.box(1.9, 0.75, 2.1, { ...SHELL, bevel: 0.28 })
  palm.position.set(0.2, 2.35, -0.1)
  palm.rotation.set(0.35, 0, 0.3)
  const wrist = kit.cylinder(0.48, 0.9, { tone: 0.4 })
  aim(wrist, [1.2, 2.78, -0.1], [2.0, 3.44, -0.1])
  const forearm = kit.cylinder(0.62, 1.3, { ...SHELL, topRadius: 0.76 })
  aim(forearm, [2.0, 3.44, -0.1], [2.8, 4.1, -0.1])

  // knuckle, then the angle round the cap where the fingertip lands
  const spec: { base: Vec3; deg: number; mid: number }[] = [
    { base: [-0.55, 2.1, 0.62], deg: -50, mid: -62 },
    { base: [-0.62, 2.1, 0.14], deg: -92, mid: -88 },
    { base: [-0.6, 2.1, -0.36], deg: -130, mid: -116 },
    { base: [-0.5, 2.1, -0.82], deg: -168, mid: -146 },
    { base: [0.65, 2.0, 0.6], deg: 62, mid: 66 },
  ]
  const fingers = spec.map(({ base, deg, mid }, i) => {
    const thumb = i === 4
    const r = thumb ? 0.34 : 0.3
    const pose = (turn: number, open: number): Vec3[] => [
      base,
      around(mid + turn * 0.45, (thumb ? 1.65 : 1.85) + open, thumb ? 1.35 : 1.65),
      around(deg + turn * 0.8, 1.72 + open, 0.72),
      around(deg + turn, CAP + 0.32 + open, -0.05),
    ]
    const rest = pose(0, 0)
    const parts = [0, 1, 2].map((j) => {
      const a = rest[j]
      const b = rest[j + 1]
      return kit.capsule([0, 0, 0], [0, span(a, b), 0], r * (1.05 - j * 0.08), { ...SHELL, radiusEnd: r * (0.97 - j * 0.08) })
    })
    const beads = [0, 1, 2].map((j) => kit.sphere(r * (1.14 - j * 0.06), JOINT))
    const lengths = parts.map((_, j) => span(rest[j], rest[j + 1]))
    return { pose, parts, beads, lengths }
  })

  // never drawn: keeps room above for the forearm when the cap lifts
  const headroom = kit.box(0.1, 0.1, 0.1)
  headroom.position.set(2.6, 4.85, -0.1)
  headroom.visible = false

  const hand = kit.group(palm, wrist, forearm, ...fingers.flatMap((f) => [...f.parts, ...f.beads]))

  return {
    root: kit.group(bottle, cap, hand, headroom),
    view: { yaw: -0.15, pitch: 0.2, sway: 0.22 },
    tick: (t, { play }) => {
      // up the thread and back down: the lift follows the turn
      const turn = play * (0.5 - 0.5 * Math.cos(t * 2.2)) * 38
      const lift = turn * 0.0116
      cap.rotation.y = (turn * Math.PI) / 180
      cap.position.y = lift
      hand.position.y = lift
      fingers.forEach((f, i) => {
        const p = f.pose(turn, (1 - play) * Math.max(0, Math.sin(t * 1.3 - i * 0.9)) * 0.2)
        f.parts.forEach((o, j) => {
          aim(o, p[j], p[j + 1])
          o.scale.y = span(p[j], p[j + 1]) / f.lengths[j] // keep the joints closed as the hand turns
        })
        f.beads.forEach((o, j) => o.position.set(...p[j]))
      })
    },
  }
}

export default build
