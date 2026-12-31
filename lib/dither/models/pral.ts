// PRAL Drone Systems: an autonomous camera drone. Four folding arms, a camera slung under the
// nose. It flies a small orbit, banking into the turn while the camera stays level.
import type { BuildModel, Vec3 } from "../kit"

const SHELL = { tone: 0.92 }
const DARK = { tone: 0.2 }
const TURN = Math.PI * 2 * 0.9 // rotor speed, radians a second: slow enough not to strobe at 30fps

const build: BuildModel = (kit) => {
  const hull = kit.box(1.4, 0.78, 2.5, { tone: 1, bevel: 0.26 })

  // [motor, where its arm folds into the hull, spin direction]
  const spec: [Vec3, Vec3, number][] = [
    [[-2, 0.12, 1.1], [-0.5, 0, 0.6], 1],
    [[2, 0.12, 1.1], [0.5, 0, 0.6], -1],
    [[-1.75, 0.3, -1.4], [-0.5, 0.05, -0.75], -1],
    [[1.75, 0.3, -1.4], [0.5, 0.05, -0.75], 1],
  ]
  const blades = spec.map(() => kit.group(kit.box(1.74, 0.01, 0.3, { tone: 1, bevel: 0 })))
  const arms = spec.map(([motor, hinge], i) => {
    const [x, y, z] = motor
    const pod = kit.cylinder(0.25, 0.42, SHELL)
    pod.position.set(x, y + 0.08, z)
    // the swept circle, with one pale pair of blades laid flat on it (any thicker and their edges flicker)
    const sweep = kit.cylinder(0.92, 0.04, { tone: 0.35 })
    sweep.position.set(x, y + 0.42, z)
    blades[i].position.set(x, y + 0.45, z)
    const arm = kit.group(kit.capsule(hinge, motor, 0.2, SHELL), pod, sweep, blades[i])
    if (i < 2) arm.add(kit.capsule([x, y, z], [x * 1.04, y - 0.75, z + 0.1], 0.15, SHELL)) // landing legs
    return arm
  })

  const lens = kit.cylinder(0.3, 0.26, DARK)
  lens.rotation.x = Math.PI / 2
  lens.position.set(0, 0, 0.5)
  const gimbal = kit.group(kit.box(1.05, 0.9, 0.9, { accent: true, bevel: 0.18 }), lens)
  gimbal.position.set(0, -0.8, 1.15)

  const craft = kit.group(hull, gimbal, ...arms)
  const flight = kit.group(craft)

  return {
    root: flight,
    view: { yaw: 0.45, pitch: 0.42, sway: 0.2 },
    tick: (t, { play }) => {
      blades.forEach((b, i) => {
        b.rotation.y = spec[i][2] * (0.7 + i * 0.45 + t * TURN)
      })
      const a = t * 1.5
      flight.position.set(play * Math.sin(a) * 0.2, Math.sin(t * 1.3) * 0.06 + play * Math.sin(a * 2) * 0.05, play * Math.cos(a) * 0.2)
      flight.rotation.y = play * Math.sin(a) * 0.35
      craft.rotation.z = Math.sin(t * 0.9) * 0.025 - play * Math.sin(a + 0.5) * 0.24
      craft.rotation.x = play * Math.cos(a) * 0.12
      gimbal.quaternion.copy(craft.quaternion).invert()
    },
  }
}

export default build
