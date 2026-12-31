// Maze Navigator: a TurtleBot (round decks, two wheels, a lidar on top) in a maze of low walls.
// It drives a corridor to its end, turns round and comes back.
import type { BuildModel } from "../kit"

const CELL = 1.5
const WALL = 0.28
const WALL_H = 0.38
const COLS = 4
const ROWS = 3
const SPEED = 1.5
const CORNER = 0.32 // radius of the robot's turns
const PIVOT = 1.1 // seconds to turn round at a dead end

// + are posts, the marks between them walls
const MAZE = [
  "+--+--+--+  +",
  "|        |  |",
  "+  +--+  +  +",
  "|  |     |  |",
  "+  +  +--+  +",
  "   |        |",
  "+--+--+--+--+",
]

const at = (col: number, row: number): [number, number] => [(col - (COLS - 1) / 2) * CELL, (row - (ROWS - 1) / 2) * CELL]

// the patrol, corner to corner, as [column, row]
const STOPS = [[3, 0], [3, 2], [1, 2], [1, 1]].map(([c, r]) => at(c, r))
const REST = 2 // how far along it the robot waits

type Piece = { length: number; pose: (d: number) => [number, number, number] } // x, z, heading (0 faces +z)

// straights joined by quarter turns
const pieces: Piece[] = []
STOPS.slice(1).forEach((to, i) => {
  const from = STOPS[i]
  const next = STOPS[i + 2]
  const len = Math.hypot(to[0] - from[0], to[1] - from[1])
  const dx = (to[0] - from[0]) / len
  const dz = (to[1] - from[1]) / len
  const heading = Math.atan2(dx, dz)
  const start = i ? CORNER : 0
  pieces.push({
    length: len - start - (next ? CORNER : 0),
    pose: (d) => [from[0] + dx * (start + d), from[1] + dz * (start + d), heading],
  })
  if (!next) return
  const nlen = Math.hypot(next[0] - to[0], next[1] - to[1])
  const nx = (next[0] - to[0]) / nlen
  const nz = (next[1] - to[1]) / nlen
  const way = Math.sign(dz * nx - dx * nz) // +1 turns toward greater heading
  pieces.push({
    length: (CORNER * Math.PI) / 2,
    pose: (d) => {
      const a = d / CORNER
      const along = CORNER * (Math.sin(a) - 1)
      const side = CORNER * (1 - Math.cos(a))
      return [to[0] + dx * along + nx * side, to[1] + dz * along + nz * side, heading + way * a]
    },
  })
})
const LENGTH = pieces.reduce((sum, p) => sum + p.length, 0)

function along(distance: number): [number, number, number] {
  let d = Math.max(0, Math.min(LENGTH, distance))
  let turned = 0 // whole turns, so the heading never jumps between pieces
  let last: number | null = null
  for (const [i, p] of pieces.entries()) {
    const here = Math.min(d, p.length)
    const start = p.pose(0)[2] + turned
    if (last !== null) turned += Math.round((last - start) / (Math.PI * 2)) * Math.PI * 2
    if (d <= p.length || i === pieces.length - 1) {
      const [x, z, h] = p.pose(here)
      return [x, z, h + turned]
    }
    last = p.pose(p.length)[2] + turned
    d -= p.length
  }
  return [0, 0, 0]
}

const smooth = (f: number) => f * f * (3 - 2 * f)

// There and back: how far along the patrol, and how far through turning round (0 out, 1 back).
const LEG = LENGTH / SPEED
function patrol(t: number) {
  const time = (t + REST / SPEED) % ((LEG + PIVOT) * 2)
  if (time < LEG) return { d: time * SPEED, back: 0 }
  if (time < LEG + PIVOT) return { d: LENGTH, back: smooth((time - LEG) / PIVOT) }
  if (time < LEG * 2 + PIVOT) return { d: LENGTH - (time - LEG - PIVOT) * SPEED, back: 1 }
  return { d: 0, back: 1 - smooth((time - LEG * 2 - PIVOT) / PIVOT) }
}

const build: BuildModel = (kit) => {
  const maze = kit.group()
  const floor = kit.box(COLS * CELL + WALL, 0.2, ROWS * CELL + WALL, { tone: 0.2, bevel: 0 })
  floor.position.y = -0.1
  maze.add(floor)

  // each run of wall is one block, so no seams show
  const wall = (c0: number, r0: number, c1: number, r1: number) => {
    const block = kit.box((c1 - c0) * CELL + WALL, WALL_H, (r1 - r0) * CELL + WALL, { tone: 0.95, bevel: 0 })
    block.position.set(((c0 + c1 - COLS) / 2) * CELL, WALL_H / 2, ((r0 + r1 - ROWS) / 2) * CELL)
    maze.add(block)
  }
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0, from = -1; c <= COLS; c++) {
      const on = c < COLS && MAZE[r * 2][c * 3 + 1] === "-"
      if (on && from < 0) from = c
      if (!on && from >= 0) {
        wall(from, r, c, r)
        from = -1
      }
    }
  }
  for (let c = 0; c <= COLS; c++) {
    for (let r = 0, from = -1; r <= ROWS; r++) {
      const on = r < ROWS && MAZE[r * 2 + 1][c * 3] === "|"
      if (on && from < 0) from = r
      if (!on && from >= 0) {
        wall(c, from, c, r)
        from = -1
      }
    }
  }

  const robot = kit.group()
  // the decks narrow a little upward, so that their sides catch the light from above
  const lower = kit.cylinder(0.42, 0.42, { topRadius: 0.34, accent: true, tone: 0.95 })
  lower.position.y = 0.44
  const upper = kit.cylinder(0.56, 0.4, { topRadius: 0.44, accent: true, tone: 0.95 })
  upper.position.y = 1.1
  robot.add(lower, upper)
  const core = kit.cylinder(0.26, 0.6, { tone: 0.05 })
  core.position.y = 0.78
  robot.add(core)
  for (const side of [-1, 1]) {
    const tyre = kit.cylinder(0.29, 0.16, { tone: 0.15 })
    tyre.rotation.z = Math.PI / 2
    tyre.position.set(side * 0.45, 0.29, 0)
    robot.add(tyre)
  }
  // the lidar: a dark drum with a pale window on one side, so its spin shows
  const drum = kit.cylinder(0.25, 0.32, { tone: 0.15 })
  const eye = kit.box(0.2, 0.33, 0.28, { tone: 1, bevel: 0 })
  eye.position.z = 0.13
  const lidar = kit.group(drum, eye)
  lidar.position.y = 1.46
  robot.add(lidar)

  return {
    root: kit.group(maze, robot),
    view: { yaw: -0.5, pitch: 0.64, sway: 0.16 },
    tick: (t, { play }) => {
      const drive = smooth(play)
      const { d, back } = patrol(t)
      // eased along the corridor, never across it
      const [x, z, heading] = along(REST + (d - REST) * drive)
      robot.position.set(x, 0, z)
      robot.rotation.y = heading + back * drive * Math.PI
      lidar.rotation.y = 0.9 + t * 4
    },
  }
}

export default build
