// Draws the 3D thumbnails: the mountain's look (8x8 Bayer, ink on the page's own colour, a warm
// accent, thin lines) on small objects. One WebGL renderer serves every tile. A model is drawn at
// one pixel per dot into a buffer of normals, tone and depth; one shader turns that into dots; the
// result is copied to the tile's own 2D canvas.

import {
  Color,
  DepthTexture,
  GLSL3,
  Group,
  Mesh,
  NearestFilter,
  Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three"
import { createKit, type BuildModel, type DitherModel } from "./kit"
import { readTheme, watchTheme, type DitherTheme } from "./theme"

const POST_VERT = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`
const POST_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D gbuf, depthTex;
uniform vec2 res;
uniform vec3 bg, ink, sunc;
uniform float dark, zStep;
out vec4 outColor;

float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y*0.75))); }
float bayer4(vec2 a){ return bayer2(0.5*a)*0.25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(0.5*a)*0.25 + bayer2(a) + 1.0/128.0; }

ivec2 clampPx(ivec2 p){ return clamp(p, ivec2(0), ivec2(res) - 1); }
vec4 G(ivec2 p){ return texelFetch(gbuf, clampPx(p), 0); }
float Z(ivec2 p){ return texelFetch(depthTex, clampPx(p), 0).r; }
vec3 N(vec4 g){ vec2 n = g.xy * 2.0 - 1.0; return vec3(n, sqrt(max(0.0, 1.0 - dot(n, n)))); }

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 g = G(p);
  if (g.a < 0.25) { outColor = vec4(0.0); return; } // whatever is behind shows through
  vec2 cell = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  float z = Z(p);

  // lines: on the nearer side of a jump in depth (a steady slope is not a jump), and along creases
  float edge = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 o = i == 0 ? ivec2(1,0) : i == 1 ? ivec2(-1,0) : i == 2 ? ivec2(0,1) : ivec2(0,-1);
    float ahead = Z(p + o) - z, behind = z - Z(p - o);
    if (G(p + o).a < 0.25 || (ahead > zStep && ahead - behind > zStep * 0.7)) edge = 1.0;
  }
  vec3 n = N(g);
  vec4 r = G(p + ivec2(1,0)), d = G(p - ivec2(0,1));
  if (r.a > 0.25 && dot(n, N(r)) < 0.4 && z <= Z(p + ivec2(1,0)) + zStep) edge = 1.0;
  if (d.a > 0.25 && dot(n, N(d)) < 0.4 && z <= Z(p - ivec2(0,1)) + zStep) edge = 1.0;

  // light from over the viewer's left shoulder
  // with a weak fill from the right so the far side does not vanish
  float diff = max(dot(n, normalize(vec3(-0.55, 0.65, 0.52))), 0.0);
  diff = max(diff, 0.45 * max(dot(n, normalize(vec3(0.8, 0.2, 0.55))), 0.0));
  float tone = g.b;
  float t = clamp(tone * (0.16 + 1.0 * diff), 0.0, 1.0);
  // ink density: shadows carry the ink on a light page, lit faces on a dark one
  float dens = dark > 0.5 ? 0.03 + pow(t, 1.5) * 0.7 : pow(1.0 - t, 1.6) * 0.82;

  vec3 col = bg;
  if (g.a > 0.75) {
    float lit = smoothstep(0.0, 0.75, diff);
    if (dark > 0.5) {
      if (bayer8(cell) < 0.12 + 0.8 * lit * (0.4 + 0.6 * tone)) col = sunc;
    } else {
      if (bayer8(cell) < (1.0 - lit) * 0.5 + (1.0 - tone) * 0.3) col = ink;
      else if (bayer8(cell + vec2(3.0, 5.0)) < 0.42 + 0.5 * lit) col = sunc;
    }
  } else if (bayer8(cell) < dens) col = ink;

  if (edge > 0.5) col = ink;
  outColor = vec4(col, 1.0);
}
`

type Tile = {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  model: DitherModel
  scene: Scene
  tilt: Group
  turn: Group
  camera: OrthographicCamera
  bounds: Bounds
  align: Align
  fit: () => void
  cols: number
  rows: number
  visible: boolean
  dirty: boolean
  still: boolean
  t: number
}

// Where the picture sits in its box: in the middle, or hard against the left edge to line up with text.
export type Align = "centre" | "left"
export type DitherHandle = { dispose(): void }

const SWAY = 0.45 // radians a second through the slow turn from side to side

const tiles = new Set<Tile>()
let renderer: WebGLRenderer | null = null
let post: { scene: Scene; camera: OrthographicCamera; material: ShaderMaterial } | null = null
const targets = new Map<string, WebGLRenderTarget>()
let theme: DitherTheme
let raf = 0
let last = 0
let lost = false
let stopWatching: (() => void) | null = null
let shutTimer: ReturnType<typeof setTimeout> | undefined
let rebuildTimer: ReturnType<typeof setTimeout> | undefined

const onLost = (e: Event) => {
  e.preventDefault()
  lost = true
  // if the browser never hands the context back, start a fresh one
  rebuildTimer = setTimeout(() => {
    destroyRenderer()
    if (createRenderer()) redraw()
  }, 3000)
}
const onRestored = () => {
  clearTimeout(rebuildTimer)
  lost = false
  redraw()
}

let hasWebGL: boolean | undefined

function createRenderer() {
  if (renderer) return true
  // ask quietly first: three logs an error when it cannot get a context
  if (hasWebGL === undefined) {
    const probe = document.createElement("canvas").getContext("webgl2")
    hasWebGL = !!probe
    probe?.getExtension("WEBGL_lose_context")?.loseContext()
  }
  if (!hasWebGL) return false
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" })
  } catch {
    return false
  }
  renderer.setPixelRatio(1)
  renderer.domElement.addEventListener("webglcontextlost", onLost)
  renderer.domElement.addEventListener("webglcontextrestored", onRestored)
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: POST_VERT,
    fragmentShader: POST_FRAG,
    uniforms: {
      gbuf: { value: null },
      depthTex: { value: null },
      res: { value: new Vector2() },
      bg: { value: new Vector3() },
      ink: { value: new Vector3() },
      sunc: { value: new Vector3() },
      dark: { value: 0 },
      zStep: { value: 0.03 },
    },
    depthTest: false,
    depthWrite: false,
  })
  const scene = new Scene()
  const quad = new Mesh(new PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  scene.add(quad)
  post = { scene, camera: new OrthographicCamera(), material }
  lost = false
  return true
}

function destroyRenderer() {
  clearTimeout(rebuildTimer)
  for (const t of targets.values()) t.dispose()
  targets.clear()
  if (post) {
    post.material.dispose()
    ;(post.scene.children[0] as Mesh).geometry.dispose()
    post = null
  }
  if (renderer) {
    renderer.domElement.removeEventListener("webglcontextlost", onLost)
    renderer.domElement.removeEventListener("webglcontextrestored", onRestored)
    renderer.dispose()
    renderer.forceContextLoss()
    renderer = null
  }
  lost = false
}

function redraw() {
  for (const t of tiles) t.dirty = true
  wake()
}
function wake() {
  if (!raf && !document.hidden) raf = requestAnimationFrame(loop)
}
const onVisibility = () => {
  if (!document.hidden) wake()
}

function loop(now: number) {
  raf = 0
  // 30 frames a second is plenty for dots this size
  const busy = [...tiles].some((t) => t.visible && t.dirty)
  if (!busy && last && now - last < 30) {
    raf = requestAnimationFrame(loop)
    return
  }
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016
  last = now
  let more = false
  for (const tile of tiles) {
    if (!tile.visible) continue
    if (tile.still) {
      if (tile.dirty) draw(tile)
      continue
    }
    tile.t += dt
    draw(tile)
    more = true
  }
  if (more && !lost && !document.hidden) raf = requestAnimationFrame(loop)
  else last = 0
}

// How the whole model is turned at time t.
function heading(model: DitherModel, t: number) {
  const { yaw = -0.5, pitch = 0.35, sway = 0.3 } = model.view ?? {}
  return { yaw: yaw + Math.sin(t * SWAY) * sway, pitch }
}

function pose(tile: Tile) {
  const t = tile.still ? 0 : tile.t
  try {
    tile.model.tick?.(t, { play: tile.still ? 0 : 1 })
  } catch (e) {
    console.error(e)
    tile.model.tick = undefined
  }
  const { yaw, pitch } = heading(tile.model, t)
  tile.turn.rotation.y = yaw
  tile.tilt.rotation.x = pitch
}

function draw(tile: Tile) {
  const { cols, rows } = tile
  if (!renderer || !post || lost || !cols || !rows) return
  pose(tile)

  const key = `${cols}x${rows}`
  let target = targets.get(key)
  if (!target) {
    if (targets.size > 6) {
      for (const t of targets.values()) t.dispose()
      targets.clear()
    }
    target = new WebGLRenderTarget(cols, rows, { minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: new DepthTexture(cols, rows) })
    targets.set(key, target)
  }

  // fit everything the model does into the tile
  const { minX, maxX, minY, maxY, depth } = tile.bounds
  const left = tile.align === "left"
  const aspect = cols / rows
  const halfH = Math.max((maxY - minY) / 2 / (left ? 0.97 : 0.88), (maxX - minX) / 2 / ((left ? 0.97 : 0.9) * aspect))
  const cam = tile.camera
  cam.left = left ? minX : (minX + maxX) / 2 - halfH * aspect
  cam.right = cam.left + halfH * aspect * 2
  cam.top = (minY + maxY) / 2 + halfH
  cam.bottom = cam.top - halfH * 2
  cam.near = depth * 0.5
  cam.far = depth * 3.5
  cam.position.z = depth * 2
  cam.updateProjectionMatrix()

  // the shared canvas only grows; each tile takes its bottom-left corner
  const size = renderer.getSize(new Vector2())
  if (size.x < cols || size.y < rows) renderer.setSize(Math.max(size.x, cols), Math.max(size.y, rows), false)

  renderer.setRenderTarget(target)
  renderer.setClearColor(new Color(0, 0, 0), 0)
  renderer.clear()
  renderer.render(tile.scene, cam)

  const u = post.material.uniforms
  u.gbuf.value = target.texture
  u.depthTex.value = target.depthTexture
  u.res.value.set(cols, rows)
  u.bg.value.set(...theme.bg).divideScalar(255)
  u.ink.value.set(...theme.ink).divideScalar(255)
  u.sunc.value.set(...theme.sun).divideScalar(255)
  u.dark.value = theme.dark ? 1 : 0
  // a step in depth worth a line: about 1/20 of the model's radius
  u.zStep.value = (depth * 0.05) / (cam.far - cam.near)

  renderer.setRenderTarget(null)
  renderer.setViewport(0, 0, cols, rows)
  renderer.render(post.scene, post.camera)

  if (tile.canvas.width !== cols || tile.canvas.height !== rows) {
    tile.canvas.width = cols
    tile.canvas.height = rows
  }
  const source = renderer.domElement
  tile.ctx.clearRect(0, 0, cols, rows)
  tile.ctx.drawImage(source, 0, source.height - rows, cols, rows, 0, 0, cols, rows)
  tile.dirty = false
}

type Bounds = { minX: number; maxX: number; minY: number; maxY: number; depth: number }

function eachPoint(root: Object3D, fn: (p: Vector3) => void) {
  const p = new Vector3()
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh) return
    const pos = m.geometry.getAttribute("position")
    for (let i = 0; i < pos.count; i++) fn(p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld))
  })
}

// The model's own middle, and the room it takes up on screen over one whole sway.
function measure(model: DitherModel, still: boolean) {
  const min = new Vector3(Infinity, Infinity, Infinity)
  const max = min.clone().negate()
  eachPoint(model.root, (p) => {
    min.min(p)
    max.max(p)
  })
  const centre = min.add(max).multiplyScalar(0.5)
  const b: Bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, depth: 0 }
  const steps = still ? 1 : 24
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * ((2 * Math.PI) / SWAY)
    model.tick?.(t, { play: still ? 0 : 1 })
    const { yaw, pitch } = heading(model, t)
    const [c, s, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]
    eachPoint(model.root, (p) => {
      p.sub(centre)
      const x = p.x * c + p.z * s
      const y = p.y * cp - (p.z * c - p.x * s) * sp
      b.minX = Math.min(b.minX, x)
      b.maxX = Math.max(b.maxX, x)
      b.minY = Math.min(b.minY, y)
      b.maxY = Math.max(b.maxY, y)
      b.depth = Math.max(b.depth, p.length())
    })
  }
  return { centre, bounds: b }
}

// Returns null when there is no WebGL.
export function mountDitherModel(host: HTMLElement, canvas: HTMLCanvasElement, build: BuildModel, { still = false, align = "centre" as Align } = {}): DitherHandle | null {
  clearTimeout(shutTimer)
  const ctx = canvas.getContext("2d")
  if (!ctx || !createRenderer()) return null

  let model: DitherModel
  let size: ReturnType<typeof measure>
  try {
    model = build(createKit())
    model.tick?.(0, { play: 0 })
    size = measure(model, still)
  } catch (e) {
    console.error(e)
    scheduleShutdown()
    return null
  }
  const scene = new Scene()
  const tilt = new Group()
  const turn = new Group()
  const hold = new Group()
  hold.position.copy(size.centre).negate()
  hold.add(model.root)
  turn.add(hold)
  tilt.add(turn)
  scene.add(tilt)

  // one canvas pixel per dot, shown at an exact multiple of the dot so none are uneven
  const fit = () => {
    const width = host.clientWidth
    const height = host.clientHeight
    if (!width || !height) return
    const cell = theme.cell
    tile.cols = Math.ceil(width / cell)
    tile.rows = Math.ceil(height / cell)
    canvas.style.width = `${tile.cols * cell}px`
    canvas.style.height = `${tile.rows * cell}px`
    canvas.style.left = align === "left" ? "0" : `${Math.floor((width - tile.cols * cell) / 2)}px`
    canvas.style.top = `${Math.floor((height - tile.rows * cell) / 2)}px`
    tile.dirty = true
    // redraw now, as resizing clears the canvas
    if (tile.visible) draw(tile)
    wake()
  }

  const tile: Tile = {
    canvas,
    ctx,
    model,
    scene,
    tilt,
    turn,
    camera: new OrthographicCamera(),
    bounds: size.bounds,
    align,
    fit,
    cols: 0,
    rows: 0,
    visible: false,
    dirty: true,
    still,
    t: 0,
  }

  // the watcher outlives the last tile until shutdown, so only start it when there is none
  if (!tiles.size) theme = readTheme()
  if (!stopWatching) {
    stopWatching = watchTheme(() => {
      theme = readTheme()
      for (const t of tiles) t.fit()
      redraw()
    })
    document.addEventListener("visibilitychange", onVisibility)
  }
  tiles.add(tile)

  const ro = new ResizeObserver(fit)
  ro.observe(host)
  const io = new IntersectionObserver(([entry]) => {
    tile.visible = entry.isIntersecting
    if (tile.visible) {
      tile.dirty = true
      wake()
    }
  })
  io.observe(host)
  fit()

  return {
    dispose() {
      if (!tiles.delete(tile)) return
      ro.disconnect()
      io.disconnect()
      tile.scene.traverse((o) => {
        const m = o as Mesh
        if (!m.isMesh) return
        m.geometry.dispose()
        for (const mat of [m.material].flat()) mat.dispose()
      })
      if (!tiles.size) scheduleShutdown()
    },
  }
}

// Let go of the WebGL context a moment after the last tile leaves (a remount reuses it).
function scheduleShutdown() {
  clearTimeout(shutTimer)
  shutTimer = setTimeout(() => {
    if (tiles.size) return
    cancelAnimationFrame(raf)
    raf = 0
    last = 0
    stopWatching?.()
    stopWatching = null
    document.removeEventListener("visibilitychange", onVisibility)
    destroyRenderer()
  }, 1000)
}
