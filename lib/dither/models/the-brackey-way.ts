// The Brackey Way: a robot that makes sandwiches. One arm on a pedestal reaches over a plate and holds
// the top slice of bread above an open sandwich; it sets the slice down and lifts it again.
import type { BuildModel } from "../kit"

const SHELL = { tone: 1 }
const JOINT = { tone: 0.3 }

const PLATE_X = -1.1 // the sandwich stands here
const SHOULDER = { x: 2.45, y: 1.6 }
const UPPER = 2.35 // link lengths
const FORE = 2.5
const LIFTED = 2.5 // height of the slice in the air, and set down on the filling
const DOWN = 1.13
const WRIST = 1.7 // wrist above the slice
const TIP = 0.6 // the slice hangs tipped toward the viewer, so its shape shows

// a slice of toast seen from above: square, with the two lobes of a loaf at the far end
const SLICE: [number, number][] = [
  [-0.95, -1.05], [0.95, -1.05], [1.05, -0.95], [1.05, 0.3], [1.22, 0.5], [1.25, 0.75], [1.1, 1.0], [0.8, 1.12],
  [-0.8, 1.12], [-1.1, 1.0], [-1.25, 0.75], [-1.22, 0.5], [-1.05, 0.3], [-1.05, -0.95],
]

const smooth = (x: number) => x * x * (3 - 2 * x)

const build: BuildModel = (kit) => {
  // orange crust, pale crumb standing just proud of it
  const slice = (thick = 0.42) => {
    const crust = kit.extrude(SLICE, thick, { accent: true, tone: 0.9, bevel: 0.05 })
    const crumb = kit.extrude(SLICE.map(([x, y]) => [x * 0.78, y * 0.78]), thick + 0.04, { tone: 1 })
    const lying = kit.group(crust, crumb)
    lying.rotation.x = -Math.PI / 2
    return kit.group(lying)
  }

  // plate, bread, lettuce with a wavy edge, tomato
  const plate = kit.lathe([[0, -0.14], [1.7, -0.14], [1.7, -0.14], [1.7, 0], [1.7, 0], [0, 0]], { tone: 0.75 })
  const bottom = slice(0.5)
  bottom.position.y = 0.25
  const leaf: [number, number][] = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    const r = 1.2 + 0.11 * Math.sin(a * 8)
    return [Math.cos(a) * r, Math.sin(a) * r * 0.95]
  })
  const lettuce = kit.extrude(leaf, 0.14, { tone: 1 })
  lettuce.rotation.x = -Math.PI / 2
  lettuce.position.y = 0.58
  const tomato = kit.cylinder(0.88, 0.26, { tone: 0.5 })
  tomato.position.y = 0.78
  const sandwich = kit.group(plate, bottom, lettuce, tomato)
  sandwich.position.x = PLATE_X

  // the gripper hangs straight down from the wrist and holds the slice by its two sides
  const held = slice()
  held.position.y = -WRIST
  const palm = kit.box(1.3, 0.36, 0.7, SHELL)
  palm.position.y = -0.45
  const neck = kit.cylinder(0.24, 0.5, JOINT)
  neck.position.y = -0.15
  const finger = (side: number) => {
    const f = kit.extrude([[0.45, -0.3], [0.8, -0.3], [1.48, -0.95], [1.48, -1.95], [1.2, -1.95], [1.2, -1.05], [0.45, -0.62]], 0.55, SHELL)
    if (side < 0) f.rotation.y = Math.PI
    return f
  }
  const gripper = kit.group(neck, palm, finger(1), finger(-1), held)

  // a link along +y from its own joint, with the joint's motor across it
  const link = (len: number, r: number, end: number) => {
    const motor = kit.cylinder(r * 1.12, r * 2.5, JOINT)
    motor.rotation.x = Math.PI / 2
    return kit.group(kit.capsule([0, 0.1, 0], [0, len, 0], r, { ...SHELL, radiusEnd: end }), motor)
  }
  const upper = link(UPPER, 0.42, 0.34)
  upper.position.set(SHOULDER.x, SHOULDER.y, 0)
  const fore = link(FORE, 0.36, 0.26)
  const wristMotor = kit.cylinder(0.32, 0.8, JOINT)
  wristMotor.rotation.x = Math.PI / 2
  gripper.add(wristMotor)

  const foot = kit.cylinder(0.85, 0.3, { tone: 0.55 })
  foot.position.set(SHOULDER.x, 0.03, 0)
  const column = kit.cylinder(0.55, 1.4, { ...SHELL, topRadius: 0.45 })
  column.position.set(SHOULDER.x, 0.8, 0)

  // put the gripper at (x, y): the two links bend to reach it, elbow up
  const reach = (x: number, y: number) => {
    const dx = x - SHOULDER.x
    const dy = y - SHOULDER.y
    const d = Math.min(Math.hypot(dx, dy), UPPER + FORE - 0.01)
    const line = Math.atan2(dy, dx)
    const a = line - Math.acos((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d))
    const ex = SHOULDER.x + Math.cos(a) * UPPER
    const ey = SHOULDER.y + Math.sin(a) * UPPER
    upper.rotation.z = a - Math.PI / 2
    fore.position.set(ex, ey, 0)
    fore.rotation.z = Math.atan2(y - ey, x - ex) - Math.PI / 2
    gripper.position.set(x, y, 0)
  }

  return {
    root: kit.group(sandwich, foot, column, upper, fore, gripper),
    view: { yaw: -0.3, pitch: 0.4, sway: 0.2 },
    tick: (t, { play }) => {
      const place = play * smooth(0.5 - 0.5 * Math.cos(t * 2.4))
      const idle = Math.sin(t * 1.1) * 0.13 * (1 - play)
      reach(PLATE_X, LIFTED + WRIST + idle - place * (LIFTED - DOWN))
      held.rotation.x = TIP * (1 - smooth(Math.min(1, place * 1.25)))
      gripper.rotation.z = Math.sin(t * 0.8) * 0.03 * (1 - play)
    },
  }
}

export default build
