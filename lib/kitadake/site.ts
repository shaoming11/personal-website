// Facts about the view, measured from GSI elevation data by scripts/kitadake/bake.py.
// The panorama image is a cylindrical projection: equal pixels per degree both ways.

export const PANO = {
  // four stacked grey panels, top to bottom: surface tone, log distance, face id, window glow
  src: "/kitadake/pano.webp",
  // half-size, for relighting: normal east, normal north, how high the sun must be to
  // reach the point when it is in the east, and when it is in the west
  light: "/kitadake/pano-light.webp",
  width: 2400,
  panelHeight: 896,
  az0: 85, // degrees clockwise from north at the left edge
  az1: 235,
  el0: -30, // degrees above the horizontal at the bottom edge
  el1: 26,
} as const

export const SITE = {
  // Bench yard of Kitadake Kata-no-koya (北岳肩の小屋), 48 m north and 6.5 m east of the hut's map point.
  camera: { lat: 35.679822, lon: 138.237778, ground: 3010.4, eye: 1.6 },
  hut: { lat: 35.6793896, lon: 138.2377064, ground: 3011.9 },
  fuji: { azimuth: 128.43, distanceKm: 56.79, elevation: 0.54 },
  summitSkyline: { azimuth: 184, elevation: 20.7 },
  credit: {
    text: "地形：国土地理院 地理院タイル（標高タイル）を加工して作成",
    textEn: "Terrain: GSI Tiles (elevation), Geospatial Information Authority of Japan, processed",
    href: "https://maps.gsi.go.jp/development/ichiran.html",
  },
} as const

export type Look = {
  yaw: number // degrees clockwise from north at the middle of the window
  pitch: number // degrees the camera is tilted up
  focal: number // focal length in CSS px
  horizonY: number // where the level horizon sits with no tilt, CSS px from the top
  yawRange: [number, number]
}

const CREST = 24 // the highest thing in view: the crest above the hut, degrees above level

// The first-person camera for a viewport in CSS pixels. `nx`, `ny` are the pointer position
// across the window (0..1); moving left turns the head left, toward Fuji, and moving up
// tilts it up a little. With no tilt the scene stays inside the bottom `extent` of the window.
export function lookFor(w: number, h: number, extent = 0.5, nx: number | null = null, ny = 0.5): Look {
  const deg = 180 / Math.PI
  if (w < 900) {
    // narrow: the column is the whole width, so a fixed low band with Fuji left of centre
    // (that is the resting view on a phone; with a mouse it can still look round to the hut)
    const yaw = nx === null ? 140.4 : 125 + 63 * Math.min(1, Math.max(0, nx))
    return { yaw, pitch: 0, focal: 1.245 * w, horizonY: 0.76 * h, yawRange: [125, 188] }
  }
  const horizonY = h * (1 - 0.36 * extent)
  const focal = Math.max((0.64 * extent * h) / Math.tan(CREST / deg), 0.42 * w)
  const half = Math.atan(w / 2 / focal) * deg
  let lo = Math.max(144, PANO.az0 + 1 + half)
  let hi = Math.min(180, PANO.az1 - 1 - half)
  if (lo > hi) lo = hi = (lo + hi) / 2
  return { yaw: lo + (hi - lo) * Math.min(1, Math.max(0, nx ?? 0.5)), pitch: Math.max(0, 0.5 - ny) * 10, focal, horizonY, yawRange: [lo, hi] }
}

// Where the sun is over Kitadake on a midsummer-ish day (1 August, declination +18 deg),
// reading `hours` as local solar time. Azimuth clockwise from north, elevation above level.
export function sunAt(hours: number): { azimuth: number; elevation: number } {
  const rad = Math.PI / 180
  const lat = SITE.camera.lat * rad
  const dec = 18 * rad
  const H = (hours - 12) * 15 * rad
  const elevation = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)) / rad
  const azimuth = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) / rad + 180 + 360) % 360
  return { azimuth, elevation }
}
