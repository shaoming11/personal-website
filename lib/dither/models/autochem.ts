// AutoCHEM: an automated wet lab. Flasks of liquid ride a turntable; a dropper on the post in the
// middle fills whichever one stops under it.
import type { BuildModel } from "../kit"

const COUNT = 4
const STEP = (Math.PI * 2) / COUNT
const RING = 1.52 // flasks from the post
const AIM = -0.5 // where the dropper points, radians from +x toward the viewer (negative)
const PERIOD = 3.2 // seconds for one flask
const NOZZLE = 2.58 // height the drop hangs at, before RAISE
const RAISE = 0.35 // lifts the dropper and arm, for a clear gap over the necks
const FALL = 1.4 // down into the neck

const clamp = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => {
  const c = clamp(x)
  return c * c * (3 - 2 * c)
}

const build: BuildModel = (kit) => {
  const flask = () => {
    const liquid = kit.lathe([[0, 0], [0.72, 0], [0.78, 0.08], [0.78, 0.16], [0.5, 0.82], [0.5, 0.82], [0, 0.82]], { accent: true, tone: 0.9 })
    const glass = kit.lathe([[0.46, 0.82], [0.25, 1.28], [0.25, 1.28], [0.25, 1.68], [0.36, 1.72], [0.36, 1.82], [0.36, 1.82], [0.24, 1.82], [0.24, 1.82], [0.2, 1.2]], { tone: 1 })
    const f = kit.group(liquid, glass)
    f.scale.setScalar(1.2)
    return f
  }

  const plate = kit.cylinder(2.55, 0.26, { tone: 0.45 })
  plate.position.y = -0.13
  const table = kit.group(plate)
  for (let i = 0; i < COUNT; i++) {
    const f = flask()
    const a = AIM + i * STEP
    f.position.set(Math.cos(a) * RING, 0, -Math.sin(a) * RING)
    table.add(f)
  }
  const base = kit.cylinder(1.6, 0.3, { tone: 0.8 })
  base.position.y = -0.41

  // the post, and an arm out to the dropper
  const post = kit.cylinder(0.24, 3.7 + RAISE, { tone: 0.8 })
  post.position.y = (3.7 + RAISE) / 2
  const arm = kit.box(2.2, 0.36, 0.5, { tone: 0.8 })
  arm.position.set(0.76, 3.5 + RAISE, 0)
  const barrel = kit.lathe([[0, 2.7], [0.1, 2.7], [0.13, 2.9], [0.45, 3.1], [0.45, 3.1], [0.45, 3.95], [0.45, 3.95], [0, 3.95]], { tone: 1 })
  const plunger = kit.group()
  const rod = kit.cylinder(0.13, 0.7, { tone: 0.4 })
  rod.position.y = 4.05
  const cap = kit.cylinder(0.36, 0.16, { tone: 0.4 })
  cap.position.y = 4.4
  plunger.add(rod, cap)
  const drop = kit.lathe([[0, -0.24], [0.16, -0.18], [0.23, -0.02], [0.17, 0.14], [0, 0.4]], { accent: true, tone: 1 })
  const dropper = kit.group(barrel, plunger, drop)
  dropper.position.set(RING, RAISE, 0)
  const head = kit.group(arm, dropper)
  head.rotation.y = AIM

  return {
    root: kit.group(base, table, post, head),
    view: { yaw: 0, pitch: 0.42, sway: 0.2 },
    tick: (t, { play }) => {
      // both ways of turning cover one flask per period, so moving between them never spins the table
      const n = Math.floor(t / PERIOD)
      const f = t / PERIOD - n
      const stepped = n + smooth((f - 0.32) / 0.36)
      table.rotation.y = (t / PERIOD + (stepped - t / PERIOD) * play) * STEP

      // the drop lets go just after the table stops, then a new one swells while it turns
      const g = (f + 0.28) % 1 // 0 as the table stops
      const fall = clamp((g - 0.1) / 0.22)
      const fresh = smooth((g - 0.45) / 0.35)
      const falling = g < 0.45
      drop.position.y = NOZZLE - (falling ? fall * fall * FALL * play : 0)
      const size = falling ? 1 - play * smooth((fall - 0.85) / 0.15) : 1 - play * (1 - fresh)
      drop.scale.setScalar(Math.max(0.001, size))
      plunger.position.y = -0.3 * play * (falling ? smooth(g / 0.2) : 1 - fresh)
    },
  }
}

export default build
