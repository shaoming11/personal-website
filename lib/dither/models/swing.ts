// Swing: an agent that trades the swings of the stock market. A candlestick chart climbing in
// waves: pale candles closed up, dark ones closed down, and the live one is the accent. All the while
// the chart moves on, a new live candle rising at the right each beat.
import type { BuildModel } from "../kit"

// one wave of the price, repeated for ever: [open, close, low, high]
const WAVE: [number, number, number, number][] = [
  [1.9, 1.15, 0.75, 2.35],
  [1.15, 0.3, -0.15, 1.5],
  [0.3, 1.6, -0.1, 2.0],
  [1.6, 3.0, 1.25, 3.5],
]
const PERIOD = WAVE.length
const CLIMB = 1.1 // how much higher each wave is than the last
const SHOWN = 7 // candles on screen
const STEP = 0.95 // from one candle to the next
const FIRST = 1 // where in the wave the chart starts, so that it ends on a high
const BEAT = 1.5 // seconds for each new candle

const mod = (n: number, m: number) => ((n % m) + m) % m
const ease = (x: number) => {
  const c = Math.max(0, Math.min(1, x))
  return c * c * (3 - 2 * c)
}

const build: BuildModel = (kit) => {
  // one more than are shown, as one leaves while the next arrives
  const candles = Array.from({ length: SHOWN + 1 }, (_, i) => {
    const [open, close, low, high] = WAVE[mod(i + FIRST, PERIOD)]
    const mid = (open + close) / 2
    const make = (look: { tone?: number; accent?: boolean }) => {
      const body = kit.box(0.64, Math.abs(close - open), 0.64, { ...look, bevel: 0 })
      const wick = kit.cylinder(0.1, high - low, look)
      wick.position.y = (high + low) / 2 - mid
      return kit.group(body, wick)
    }
    const plain = make({ tone: close > open ? 1 : 0.12 })
    const live = make({ accent: true, tone: 0.9 })
    return { root: kit.group(plain, live), plain, live, mid }
  })

  return {
    root: kit.group(...candles.map((c) => c.root)),
    view: { yaw: -0.38, pitch: 0.24, sway: 0.16 },
    tick: (t, { play }) => {
      // How many candles the chart has moved on. A whole wave looks the same as none, so it stays
      // within half a wave of the rest pose and has little to undo when the pointer leaves.
      const beat = t / BEAT
      const run = mod(Math.floor(beat) + ease((beat % 1) / 0.7) + PERIOD / 2, PERIOD) - PERIOD / 2
      const moved = run * ease((play - 0.05) / 0.9)
      const newest = SHOWN - 1 + Math.ceil(moved - 1e-3)
      const live = SHOWN - 1 + Math.round(moved) // the accent passes on once the new candle is half grown

      candles.forEach((c, i) => {
        // the candle of the endless series that this mesh stands for now
        const k = newest - mod(newest - i, candles.length)
        const slot = k - moved
        const size = Math.min(1, 1 + slot, SHOWN - slot) // small as it leaves on the left and arrives on the right
        const hidden = size < 0.12 // too small to draw as more than a stray dot
        const waves = Math.floor((k + FIRST) / PERIOD)
        // the whole chart sinks as it climbs, so it never leaves the frame
        const y = c.mid + (waves - moved / PERIOD) * CLIMB
        const breath = Math.sin(t * 1.3 - k * 0.7) * 0.04
        c.root.position.set((hidden ? SHOWN / 2 : slot) * STEP, hidden ? 1.5 : y + breath, 0)
        c.root.scale.setScalar(Math.max(0.001, size))
        c.root.visible = !hidden
        c.live.visible = k === live
        c.plain.visible = k !== live
        c.live.scale.y = 1 + Math.sin(t * 2.6) * 0.04 // the live price is never quite still
      })
    },
  }
}

export default build
