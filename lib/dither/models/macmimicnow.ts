// MacMimicNow: a motion-captured dance on a MacBook. A humanoid robot holds a disco pose on an open
// laptop. Its ankles are fixed to the keyboard; the hips move and the knees are solved from the two.
import type { Object3D } from "three"
import type { BuildModel, Vec3 } from "../kit"

const THIGH = 1.16
const SHIN = 1.12
const UPPER = 0.86
const FOREARM = 0.82
const SHELL = { accent: true, tone: 0.95 }
const JOINT = { tone: 0.3 }

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// stand a part made along +y at `from`, pointing to `to`
function aim(o: Object3D, from: Vec3, to: Vec3) {
  const up = o.position.clone().set(0, 1, 0)
  o.position.set(...from)
  o.quaternion.setFromUnitVectors(up, o.position.clone().set(...unit(add(to, from, -1))))
}

// the knee of a leg from hip to ankle, bent toward `pole`
function knee(hip: Vec3, ankle: Vec3, pole: Vec3): Vec3 {
  const way = add(ankle, hip, -1)
  const d = Math.min(Math.hypot(...way), (THIGH + SHIN) * 0.995)
  const dir = unit(way)
  const along = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d)
  const out = Math.sqrt(Math.max(0, THIGH * THIGH - along * along))
  return add(add(hip, dir, along), unit(add(pole, dir, -dot(pole, dir))), out)
}

const build: BuildModel = (kit) => {
  // laptop, its deck at y = 0
  const base = kit.box(4.9, 0.26, 2.7, { tone: 0.8, bevel: 0.1 })
  base.position.set(0, -0.17, 0)
  const keys = kit.box(4.1, 0.06, 1.9, { tone: 0.2, bevel: 0 })
  keys.position.set(0, -0.03, -0.15)
  const lid = kit.box(4.9, 2.8, 0.16, { tone: 0.8, bevel: 0.07 })
  lid.position.y = 1.4
  const screen = kit.box(4.4, 2.3, 0.06, { tone: 0.12, bevel: 0 })
  screen.position.set(0, 1.43, 0.09)
  const top = kit.group(lid, screen)
  top.position.set(0, -0.08, -1.3)
  top.rotation.x = -0.25

  // hips, chest and head
  const pelvis = kit.box(0.92, 0.42, 0.56, { ...SHELL, bevel: 0.14 })
  const waist = kit.cylinder(0.25, 0.4, JOINT)
  waist.position.y = 0.32
  const chest = kit.extrude(
    [[-0.36, 0.45], [0.36, 0.45], [0.6, 1.05], [0.56, 1.42], [-0.56, 1.42], [-0.6, 1.05]],
    0.66,
    { ...SHELL, bevel: 0.09 },
  )
  const neck = kit.cylinder(0.16, 0.4, JOINT)
  neck.position.y = 1.6
  const skull = kit.sphere(0.5, SHELL)
  skull.scale.set(0.92, 1.12, 1)
  const visor = kit.sphere(0.44, { tone: 0.1 })
  visor.scale.set(0.92, 0.72, 0.75)
  visor.position.set(0, -0.02, 0.28)
  const head = kit.group(skull, visor)
  head.position.y = 2.12

  // arms hang off the chest and move in its plane
  const arms = [-1, 1].map((side) => {
    const shoulder = kit.sphere(0.32, JOINT)
    const upper = kit.capsule([0, 0, 0], [0, UPPER, 0], 0.27, { ...SHELL, radiusEnd: 0.22 })
    const elbow = kit.sphere(0.265, JOINT)
    const fore = kit.group(kit.capsule([0, 0.08, 0], [0, FOREARM, 0], 0.22, { ...SHELL, radiusEnd: 0.24 }))
    const hand = kit.sphere(0.27, JOINT)
    hand.position.y = FOREARM + 0.24
    fore.add(hand)
    return { side, shoulder, upper, elbow, fore }
  })
  const torso = kit.group(waist, chest, neck, head, ...arms.flatMap((a) => [a.shoulder, a.upper, a.elbow, a.fore]))

  const legs = [-1, 1].map((side) => {
    const ankle: Vec3 = [side * 1.12, 0.3, side < 0 ? 0.2 : -0.15]
    const foot = kit.box(0.5, 0.28, 0.95, { tone: 0.95, bevel: 0.1 })
    foot.position.set(ankle[0] + side * 0.08, 0.14, ankle[2] + 0.16)
    foot.rotation.y = side * 0.5
    const thigh = kit.capsule([0, 0, 0], [0, THIGH, 0], 0.36, { ...SHELL, radiusEnd: 0.29 })
    const shin = kit.capsule([0, 0, 0], [0, SHIN, 0], 0.3, { ...SHELL, radiusEnd: 0.22 })
    const cap = kit.sphere(0.32, JOINT)
    return { side, ankle, foot, thigh, shin, cap }
  })

  const robot = kit.group(pelvis, torso, ...legs.flatMap((l) => [l.foot, l.thigh, l.shin, l.cap]))

  return {
    root: kit.group(base, keys, top, robot),
    view: { yaw: -0.3, pitch: 0.2, sway: 0.22 },
    tick: (t, { play }) => {
      const beat = t * 3.6
      // 1 is the pose at rest, -1 its mirror image; the dance swings between them
      const s = mix(1 - (1 - Math.cos(t * 1.3)) * 0.05, Math.cos(beat), play)
      const dip = play * (0.5 - 0.5 * Math.cos(beat * 2)) * 0.22 + (1 - play) * (1 - Math.cos(t * 2.6)) * 0.04
      const shift = (1 - play) * Math.sin(t * 1.3) * 0.15 // weight from foot to foot at rest

      const hips: Vec3 = [-s * 0.3 + shift, 1.98 - dip, 0]
      const roll = s * 0.12
      pelvis.position.set(...hips)
      pelvis.rotation.z = roll
      torso.position.set(...hips)
      torso.rotation.z = -s * 0.13 + shift * 0.4
      torso.rotation.y = s * 0.16
      head.rotation.z = -s * 0.12
      head.rotation.y = s * 0.35

      for (const l of legs) {
        const hip = add(hips, [l.side * 0.36 * Math.cos(roll), l.side * 0.36 * Math.sin(roll) - 0.12, 0])
        const k = knee(hip, l.ankle, [l.side * 0.9, 0, 0.7])
        aim(l.thigh, hip, k)
        aim(l.shin, k, l.ankle)
        l.cap.position.set(...k)
      }
      for (const a of arms) {
        const up = (1 + a.side * s) / 2 // 0 hand by the hip, 1 hand in the air
        const angles = [mix(-0.6, 0.55, up), mix(-2.45, 1.15, up)]
        const [upper, fore] = angles.map((r): Vec3 => [a.side * Math.cos(r), Math.sin(r), 0.12])
        const from: Vec3 = [a.side * 0.76, 1.2, 0]
        const elbow = add(from, unit(upper), UPPER)
        a.shoulder.position.set(...from)
        aim(a.upper, from, elbow)
        a.elbow.position.set(...elbow)
        aim(a.fore, elbow, add(elbow, fore))
      }
    },
  }
}

export default build
