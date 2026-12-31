// The Matrix: three ESP32 camera cars moving as a swarm. A lead car and two behind it, each a flat
// deck on four big wheels with a camera on a stalk. The formation drives a figure eight.
import type { BuildModel } from "../kit"

const WHEEL = 0.46 // wheel radius
const REPEAT = Math.PI // the wheel, with one bar across it, looks the same every half turn
const BASE = 1.35 // between the axles
const SPEED = 1.7 // along the figure eight, per second
const STEPS = 240

// Half sizes of the figure eight: across, and along the way the cars face. A figure eight, not a ring:
// its heading swings out and back rather than winding up, so easing it in and out never jumps.
const ACROSS = 0.85
const ALONG = 0.5

// the figure eight walked in even steps: distance so far, position, heading (0 faces +z), curvature
const route = (() => {
  const at = (u: number) => [ACROSS * Math.sin(u), -ALONG * Math.sin(2 * u)]
  const FINE = 4000
  const dist = [0]
  for (let i = 1; i <= FINE; i++) {
    const [ax, az] = at(((i - 1) / FINE) * Math.PI * 2)
    const [bx, bz] = at((i / FINE) * Math.PI * 2)
    dist.push(dist[i - 1] + Math.hypot(bx - ax, bz - az))
  }
  const length = dist[FINE]
  const points: { x: number; z: number; heading: number; bend: number }[] = []
  let j = 0
  for (let i = 0; i <= STEPS; i++) {
    const want = (i / STEPS) * length
    while (j < FINE && dist[j + 1] < want) j++
    const f = j >= FINE ? 0 : (want - dist[j]) / (dist[j + 1] - dist[j])
    const u = ((j + f) / FINE) * Math.PI * 2
    const [x, z] = at(u)
    const dx = ACROSS * Math.cos(u)
    const dz = -2 * ALONG * Math.cos(2 * u)
    const ddx = -ACROSS * Math.sin(u)
    const ddz = 4 * ALONG * Math.sin(2 * u)
    let heading = Math.atan2(dx, dz)
    // keep it continuous from one step to the next
    const before = points[i - 1]?.heading ?? heading
    heading += Math.round((before - heading) / (Math.PI * 2)) * Math.PI * 2
    points.push({ x, z, heading, bend: (ddx * dz - ddz * dx) / Math.hypot(dx, dz) ** 3 })
  }
  return { length, points }
})()

const mix = (a: number, b: number, f: number) => a + (b - a) * f

const build: BuildModel = (kit) => {
  const wheel = () => {
    const spin = kit.group()
    const tyre = kit.cylinder(WHEEL, 0.34, { tone: 0.3 })
    tyre.rotation.z = Math.PI / 2
    spin.add(tyre)
    // one pale bar across it, all but flush so that it draws no lines, to show the turning
    spin.add(kit.box(0.36, WHEEL * 1.5, 0.2, { tone: 1, bevel: 0 }))
    return spin
  }

  const car = (x: number, z: number, turn: number, accent: boolean) => {
    const paint = { tone: 0.92, accent }
    const wheels = [-1, 1].flatMap((side) =>
      [-1, 1].map((end) => {
        const spin = wheel()
        const steer = kit.group(spin)
        steer.position.set(side * 0.72, WHEEL, (end * BASE) / 2)
        return { spin, steer, front: end > 0 }
      }),
    )
    const deck = kit.box(1.0, 0.34, 2.25, { ...paint, bevel: 0.08 })
    deck.position.y = 0.68
    const stalk = kit.box(0.24, 0.75, 0.24, { tone: 0.6, bevel: 0 })
    stalk.position.set(0, 1.15, 0.45)
    const eye = kit.cylinder(0.24, 0.3, { tone: 0.1 })
    eye.rotation.x = Math.PI / 2
    eye.position.z = 0.32
    const head = kit.group(kit.box(0.86, 0.62, 0.42, { ...paint, bevel: 0.06 }), eye)
    head.position.set(0, 1.75, 0.45)
    const body = kit.group(deck, stalk, head)
    const root = kit.group(body, ...wheels.map((w) => w.steer))
    return { root, body, head, wheels, x, z, turn }
  }

  const cars = [car(0.9, 1.35, 0, true), car(-1.95, 0.25, 0.15, false), car(0.95, -1.75, -0.12, false)]

  return {
    root: kit.group(...cars.map((c) => c.root)),
    view: { yaw: -0.6, pitch: 0.5, sway: 0.22 },
    tick: (t, { play }) => {
      const drive = play * play * (3 - 2 * play)
      const gone = t * SPEED
      const s = ((gone / route.length) % 1) * STEPS
      const i = Math.floor(s)
      const a = route.points[i]
      const b = route.points[Math.min(STEPS, i + 1)]
      const heading = mix(a.heading, b.heading, s - i)
      const steer = Math.atan(BASE * mix(a.bend, b.bend, s - i))
      // only the part of a turn that shows needs to ease in
      const roll = ((gone / WHEEL + REPEAT / 2) % REPEAT) - REPEAT / 2

      cars.forEach((c, n) => {
        c.root.position.set(c.x + drive * mix(a.x, b.x, s - i), 0, c.z + drive * mix(a.z, b.z, s - i))
        c.root.rotation.y = c.turn * (1 - drive) + drive * heading
        for (const w of c.wheels) {
          w.spin.rotation.x = drive * roll
          if (w.front) w.steer.rotation.y = drive * Math.max(-0.5, Math.min(0.5, steer))
        }
        // at rest the cameras look about, each in its own time
        c.head.rotation.y = Math.sin(t * (0.7 + n * 0.13) + n * 2.1) * mix(0.4, 0.15, drive)
        c.body.position.y = Math.sin(t * 1.6 + n * 1.7) * 0.015 + drive * Math.sin(t * 11 + n * 2) * 0.02
      })
    },
  }
}

export default build
