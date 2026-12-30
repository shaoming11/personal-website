// Draws the Kitadake panorama as an ordered dither on the page's own background colour.
// The picture is baked once (see scripts/kitadake); here one fragment shader turns its
// tone into dots at device pixels, so the pattern stays crisp at any size. Only a slow
// valley mist moves by itself; the camera is first-person and turns with the pointer.

import { PANO, lookFor } from "./site"

export type Palette = "mono" | "warm"
export type KitadakeOptions = {
  palette: Palette
  strength: number // ink strength in the side margins, 0..1
  quiet: number // ink strength behind the text column, 0..1
  column: number // width of the text column in CSS px
  cell: number // dither cell in CSS px
  extent: number // share of the window height the scene may fill, from the bottom
}
export const DEFAULTS: KitadakeOptions = { palette: "warm", strength: 0.5, quiet: 0.16, column: 600, cell: 2, extent: 0.5 }

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`
const FRAG = `
precision highp float;
uniform sampler2D pano, light;
uniform vec3 sunDir;        // toward the sun: east, north, up
uniform float sunEl;        // sun elevation, degrees
uniform vec2 res;          // drawing buffer, device px
uniform float dpr, cellCss, time, dark, warm, strength, quiet, column;
uniform vec4 view;         // yaw, pitch (radians), focal length, horizon y (CSS px)
uniform vec4 range;        // az0, az1, el0, el1
uniform vec2 texel;        // 1/width, 1/panelHeight
uniform vec3 bg, ink, sunc;

float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y*0.75))); }
float bayer4(vec2 a){ return bayer2(0.5*a)*0.25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(0.5*a)*0.25 + bayer2(a); }

float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 q){
  vec2 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}

// direction (degrees: azimuth, elevation) seen through a point of the window, in CSS px
vec2 look(vec2 css){
  vec3 r = normalize(vec3(css.x - 0.5 * res.x / dpr, view.w - css.y, view.z));
  float cp = cos(view.y), sp = sin(view.y);
  r = vec3(r.x, r.y * cp + r.z * sp, r.z * cp - r.y * sp);          // tilt up
  return vec2(degrees(view.x + atan(r.x, r.z)), degrees(asin(clamp(r.y, -1.0, 1.0))));
}
// one of the four stacked panels at a point given in degrees
// pano: 0 surface tone, 1 distance, 2 face id, 3 window glow; light: 0 normal east, 1 normal north, 2 / 3 sun horizon east / west
float panelOf(sampler2D t, vec2 ae, float n, float above, float m){
  float u = clamp((ae.x - range.x) / (range.y - range.x), m*texel.x, 1.0 - m*texel.x);
  float v = (range.w - ae.y) / (range.w - range.z);
  if (v < 0.0) return above;                         // above the picture: sky
  v = clamp(v, 1.5*m*texel.y, 1.0 - 1.5*m*texel.y);
  return texture2D(t, vec2(u, (n + v) / 4.0)).r;
}
float panel(vec2 ae, float n, float above){ return panelOf(pano, ae, n, above, 1.0); }
float lightAt(vec2 ae, float n, float above){ return panelOf(light, ae, n, above, 2.0); }


void main(){
  float px = cellCss * dpr;
  vec2 fc = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
  vec2 cell = floor(fc / px);
  vec2 css = (cell + 0.5) * cellCss;                 // centre of the cell in CSS px
  vec2 ae = look(css);

  float alb = panel(ae, 0.0, 1.0), z = panel(ae, 1.0, 1.0), id = panel(ae, 2.0, 0.0), glow = panel(ae, 3.0, 0.0);
  // light it for where the sun is now
  vec2 nxy = vec2(lightAt(ae, 0.0, 0.5), lightAt(ae, 1.0, 0.5)) * 2.0 - 1.0;
  vec3 nrm = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
  float need = (sunDir.x > 0.0 ? lightAt(ae, 2.0, 0.0) : lightAt(ae, 3.0, 0.0)) * 60.0;   // degrees the sun must clear
  float day = smoothstep(-2.0, 5.0, sunEl);
  float direct = max(dot(nrm, sunDir), 0.0) * smoothstep(need - 1.5, need + 1.5, sunEl) * day;
  float solid = step(0.02, id);
  float amb = mix(0.22 + 0.16 * nrm.z, 0.3 + 0.1 * nrm.z, solid) * mix(0.45, 1.0, smoothstep(-8.0, 4.0, sunEl));
  float tone = pow(clamp(alb * (amb + 1.25 * direct), 0.0, 1.0), 0.8);
  float lamp = glow * (1.0 - smoothstep(8.0, 20.0, sunEl));          // the hut's windows come on toward evening
  tone = max(tone, lamp);
  float lowSun = 1.0 - smoothstep(12.0, 34.0, sunEl);                // the light is only orange when the sun is low
  direct = max(direct * clamp(alb * 2.0, 0.0, 1.0) * lowSun, lamp);
  float sky = smoothstep(0.955, 0.985, z);
  float far = smoothstep(0.62, 0.93, z) * (1.0 - sky);

  // slow mist lying in the valleys between the far ridges
  vec2 mq = vec2(ae.x * 0.11 + time * 0.012, ae.y * 0.9 - time * 0.003);
  float mist = vnoise(mq) * 0.65 + vnoise(mq * 2.3 + 7.0) * 0.35;
  mist = smoothstep(0.42, 0.78, mist) * smoothstep(0.66, 0.8, z) * (1.0 - smoothstep(0.9, 0.93, z)) * (1.0 - sky);

  // ink density: shadows carry the ink on a light page, lit faces carry it on a dark one
  float t2 = smoothstep(0.2, 0.62, tone);
  float d = mix(pow(1.0 - t2, 1.35) * 0.5, pow(t2, 1.7) * 0.85, dark);
  d = mix(d, mix(0.1, 0.22, dark), far * 0.88);
  d = mix(d, mix(0.02, 0.34, dark), mist * 0.8);
  d *= 1.0 - sky;

  // a line along every silhouette, drawn on the nearer side
  vec2 aR = look(css + vec2(cellCss, 0.0)), aL = look(css - vec2(cellCss, 0.0));
  vec2 aU = look(css - vec2(0.0, cellCss)), aD = look(css + vec2(0.0, cellCss));
  float zr = panel(aR, 1.0, 1.0), zl = panel(aL, 1.0, 1.0), zu = panel(aU, 1.0, 1.0);
  float edge = step(0.028, max(max(zr, zl), zu) - z);
  // and along the creases of the hut and benches, where the face changes
  float crease = max(abs(panel(aR, 2.0, 0.0) - id), abs(panel(aD, 2.0, 0.0) - id));
  edge = max(edge, step(0.03, crease));

  float on = max(step(bayer8(cell) + 0.004, d), edge);

  // low sun: lit faces pick up the warm colour
  float w = warm * smoothstep(0.2, 0.75, direct) * (1.0 - far * 0.55) * (1.0 - sky);
  float wOn = step(bayer8(cell + vec2(3.0, 5.0)) + 0.004, w * mix(0.5, 0.9, dark));
  vec3 col = mix(ink, sunc, wOn * mix(0.0, 1.0, dark));
  float lightWarm = (1.0 - dark) * wOn * (1.0 - on);  // on a light page the warm dots sit in the lit, empty areas
  col = mix(col, sunc, lightWarm);
  on = max(on, lightWarm);

  // keep the text column quiet for its whole height; a little more along the bottom
  float cx = 0.5 * res.x / dpr, hgt = res.y / dpr;
  float inCol = 1.0 - smoothstep(0.5*column - 20.0, 0.5*column + 160.0, abs(css.x - cx));
  float a = mix(strength, quiet, inCol);
  a = max(a, mix(quiet, strength, 0.45) * inCol * smoothstep(0.78, 1.0, css.y / hgt));
  gl_FragColor = vec4(mix(bg, col, on * a), 1.0);
}
`

type RGB = [number, number, number]

export function createKitadake(canvas: HTMLCanvasElement, initial: Partial<KitadakeOptions> = {}) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: true })
  if (!gl) return null
  const opts: KitadakeOptions = { ...DEFAULTS, ...initial }

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader")
    return sh
  }
  const prog = gl.createProgram()!
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, "p")
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const U = (name: string) => gl.getUniformLocation(prog, name)

  const loadTexture = (unit: number, src: string) => {
    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([255]))
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return new Promise<void>((resolve, reject) => {
      const img = new Image()
      img.decoding = "async"
      img.onload = () => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img)
        resolve()
      }
      img.onerror = () => reject(new Error("kitadake panorama failed to load"))
      img.src = src
    })
  }

  let loaded = false
  let bg: RGB = [1, 1, 1]
  let ink: RGB = [0, 0, 0]
  let dpr = 1
  let cssW = 1
  let cssH = 1
  let lastTime = 0
  // where the pointer is across the window, and the eased camera that follows it
  let aimX: number | null = null
  let aimY = 0.5
  let yaw: number | null = null
  let pitch = 0
  let lastDraw = 0
  // toward the sun (east, north, up) and its elevation in degrees; default is a summer evening
  let sun = { az: 285, el: 10 }

  const ready = Promise.all([loadTexture(0, PANO.src), loadTexture(1, PANO.light)]).then(() => {
    loaded = true
  })

  // size the drawing buffer; pass explicit numbers to render a still at an exact size
  function resize(w?: number, h?: number, ratio?: number) {
    cssW = Math.max(1, Math.round(w ?? canvas.clientWidth ?? window.innerWidth))
    cssH = Math.max(1, Math.round(h ?? canvas.clientHeight ?? window.innerHeight))
    dpr = ratio ?? Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
    gl!.viewport(0, 0, canvas.width, canvas.height)
  }

  let moving = false
  let cam = { yaw: 0, pitch: 0, focal: 1, horizonY: 0 }
  function frame(seconds = lastTime, ease = true) {
    if (!loaded) return
    lastTime = seconds
    const target = lookFor(cssW, cssH, opts.extent, aimX, aimY)
    const t = performance.now()
    const k = yaw === null || ease === false ? 1 : 1 - Math.exp(-Math.min(0.1, (t - lastDraw) / 1000) * 1.6) // low rate = heavy, slow-settling camera
    lastDraw = t
    yaw = (yaw ?? target.yaw) + (target.yaw - (yaw ?? target.yaw)) * k
    yaw = Math.min(target.yawRange[1], Math.max(target.yawRange[0], yaw))
    pitch += (target.pitch - pitch) * k
    cam = { yaw, pitch, focal: target.focal, horizonY: target.horizonY }
    moving = Math.abs(target.yaw - yaw) > 0.01 || Math.abs(target.pitch - pitch) > 0.01
    const dark = bg[0] + bg[1] + bg[2] < 1.5 ? 1 : 0
    gl!.uniform1i(U("pano"), 0)
    gl!.uniform1i(U("light"), 1)
    const sa = (sun.az * Math.PI) / 180
    const se = (sun.el * Math.PI) / 180
    gl!.uniform3f(U("sunDir"), Math.sin(sa) * Math.cos(se), Math.cos(sa) * Math.cos(se), Math.sin(se))
    gl!.uniform1f(U("sunEl"), sun.el)
    gl!.uniform2f(U("res"), canvas.width, canvas.height)
    gl!.uniform1f(U("dpr"), dpr)
    gl!.uniform1f(U("cellCss"), opts.cell)
    gl!.uniform1f(U("time"), seconds)
    gl!.uniform1f(U("dark"), dark)
    gl!.uniform1f(U("warm"), opts.palette === "warm" ? 1 : 0)
    gl!.uniform1f(U("strength"), opts.strength)
    gl!.uniform1f(U("quiet"), opts.quiet)
    gl!.uniform1f(U("column"), Math.min(opts.column, cssW))
    gl!.uniform4f(U("view"), (yaw * Math.PI) / 180, (pitch * Math.PI) / 180, target.focal, target.horizonY)
    gl!.uniform4f(U("range"), PANO.az0, PANO.az1, PANO.el0, PANO.el1)
    gl!.uniform2f(U("texel"), 1 / PANO.width, 1 / PANO.panelHeight)
    gl!.uniform3f(U("bg"), bg[0], bg[1], bg[2])
    gl!.uniform3f(U("ink"), ink[0], ink[1], ink[2])
    // evening sun: amber on a dark page, a deeper burnt orange on a light one
    if (dark) gl!.uniform3f(U("sunc"), 0.96, 0.62, 0.3)
    else gl!.uniform3f(U("sunc"), 0.83, 0.42, 0.16)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  return {
    ready,
    resize,
    frame,
    // page background and text colour as sRGB bytes
    setColors(b: RGB, i: RGB) {
      bg = [b[0] / 255, b[1] / 255, b[2] / 255]
      ink = [i[0] / 255, i[1] / 255, i[2] / 255]
    },
    // put the sun somewhere: azimuth clockwise from north, elevation above level, degrees
    setSun(az: number, el: number) {
      sun = { az, el }
    },
    // point the camera: where the pointer is across the window, 0..1 each way
    aim(nx: number, ny: number) {
      aimX = nx
      aimY = ny
    },
    // where a direction (degrees) lands in the window, in CSS px; null when behind the camera
    project(az: number, el: number) {
      const rad = Math.PI / 180
      const d = (az - cam.yaw) * rad
      const x = Math.sin(d) * Math.cos(el * rad)
      const y0 = Math.sin(el * rad)
      const z0 = Math.cos(d) * Math.cos(el * rad)
      const cp = Math.cos(cam.pitch * rad)
      const sp = Math.sin(cam.pitch * rad)
      const y = y0 * cp - z0 * sp
      const z = z0 * cp + y0 * sp
      if (z <= 0.05) return null
      return { x: cssW / 2 + (cam.focal * x) / z, y: cam.horizonY - (cam.focal * y) / z }
    },
    // true while the camera is still easing toward where the pointer is
    get moving() {
      return moving
    },
    setOptions(o: Partial<KitadakeOptions>) {
      Object.assign(opts, o)
    },
    dispose() {
      gl!.getExtension("WEBGL_lose_context")?.loseContext()
    },
  }
}

export type KitadakeEngine = NonNullable<ReturnType<typeof createKitadake>>
