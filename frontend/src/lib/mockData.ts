import type { HealthResponse, RawEEGResponse, BandsResponse, InsightResponse, NarrativeResponse } from '../types/sensor'

// ─── Internal simulation state ────────────────────────────────────────────────
// All mock generators use time-based drift so values animate realistically.

let _t = 0

function tick() {
  _t += 0.05
}

function noise(scale = 1): number {
  return (Math.random() - 0.5) * 2 * scale
}

function sine(freq: number, amp: number, phase = 0): number {
  return Math.sin(_t * freq + phase) * amp
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

// ─── /health ──────────────────────────────────────────────────────────────────

export function mockHealth(): HealthResponse {
  return { status: 'ok', timestamp: Date.now() }
}

// ─── /eeg/raw — called every 50ms ────────────────────────────────────────────
// Returns a 16-sample buffer mimicking a live EEG signal: alpha + theta + noise.

export function mockRawEEG(): RawEEGResponse {
  tick()
  const samples: number[] = []
  for (let i = 0; i < 16; i++) {
    const alpha = sine(8, 40, i * 0.3)       // 8–12 Hz alpha band
    const theta = sine(5, 20, i * 0.5)       // 4–7 Hz theta band
    const artifact = noise(5)
    samples.push(alpha + theta + artifact)
  }
  return { samples, timestamp: Date.now(), channel: 'Fp1' }
}

// ─── /eeg/bands — called every 500ms ─────────────────────────────────────────
// Values drift slowly through plausible ranges. Composite drives the card percentage.

let _mindBase = 42
let _bodyBase = 55
let _envBase = 30
let _edaBase = 3.2
let _hrBase = 68
let _tempBase = 36.4
let _accelX = 0
let _accelY = 0
let _accelZ = 0.98   // gravity

export function mockBands(): BandsResponse {
  // Slowly drift composites with bounded random walk
  _mindBase = clamp(_mindBase + noise(1.5), 35, 85)
  _bodyBase = clamp(_bodyBase + noise(1.2), 30, 90)
  _envBase  = clamp(_envBase  + noise(1.0), 15, 75)
  _edaBase  = clamp(_edaBase  + noise(0.2), 0.5, 18)
  _hrBase   = clamp(_hrBase   + noise(1.0), 52, 110)
  _tempBase = clamp(_tempBase + noise(0.05), 35.5, 37.8)

  // Accelerometer — gentle motion drift
  _accelX = clamp(_accelX + noise(0.04), -1.2, 1.2)
  _accelY = clamp(_accelY + noise(0.04), -1.2, 1.2)
  _accelZ = clamp(_accelZ + noise(0.02), 0.7, 1.3)

  return {
    mind: {
      delta: clamp(20 + noise(5), 0, 100),
      theta: clamp(25 + noise(6), 0, 100),
      alpha: clamp(_mindBase * 0.6 + noise(4), 0, 100),
      beta:  clamp(_mindBase * 0.4 + noise(5), 0, 100),
      gamma: clamp(10 + noise(4), 0, 100),
      composite: Math.round(_mindBase),
    },
    body: {
      eda:  parseFloat(_edaBase.toFixed(1)),
      hr:   Math.round(_hrBase),
      temp: parseFloat(_tempBase.toFixed(1)),
      composite: Math.round(_bodyBase),
    },
    environment: {
      accel_x: parseFloat(_accelX.toFixed(3)),
      accel_y: parseFloat(_accelY.toFixed(3)),
      accel_z: parseFloat(_accelZ.toFixed(3)),
      composite: Math.round(_envBase),
    },
    timestamp: Date.now(),
  }
}

// ─── /eeg/insight — called every 5000ms ──────────────────────────────────────
// Derives state from the current mind composite. Cycles through states in demo mode.

let _insightCycle = 0
const _insightStates: InsightResponse['state'][] = [
  'CALIBRATING', 'STABLE', 'STABLE', 'WATCH', 'STABLE', 'CRITICAL', 'WATCH', 'STABLE',
]
const _insightReasons: Record<InsightResponse['state'], string> = {
  STABLE:      'baseline cognitive rhythm',
  WATCH:       'cognitive strain rising',
  CRITICAL:    'high arousal — stress threshold exceeded',
  CALIBRATING: 'initialising sensor baseline',
  OFFLINE:     'no signal received',
}

export function mockInsight(): InsightResponse {
  const state = _insightStates[_insightCycle % _insightStates.length]
  _insightCycle++
  return {
    state,
    reason: _insightReasons[state],
    confidence: parseFloat((0.75 + Math.random() * 0.2).toFixed(2)),
    timestamp: Date.now(),
  }
}

// ─── /eeg/narrative — called every 15000ms ────────────────────────────────────
// Cycles through realistic LLM-style narrative strings.

const _narratives = [
  "Your body looked focused, not stressed.",
  "You seemed calm alone, but more activated when people got close.",
  "This moment felt socially charged, but not negative.",
  "Cognitive load was high — you were working through something complex.",
  "Elevated arousal, but no signs of acute distress.",
  "Your attention was scattered briefly, then snapped back into focus.",
  "Heart rate and EDA moved together — your body registered that.",
]

let _narrativeIdx = 0

export function mockNarrative(): NarrativeResponse {
  const text = _narratives[_narrativeIdx % _narratives.length]
  _narrativeIdx++
  return {
    text,
    timestamp: Date.now(),
    model: 'mock-llm',
  }
}

// ─── Seeded EDA / HR sparkline history ───────────────────────────────────────
// Pre-generate 30 points of sparkline history for initial render.

export function seedSparkline(base: number, spread: number, length = 30): number[] {
  const pts: number[] = []
  let v = base
  for (let i = 0; i < length; i++) {
    v = clamp(v + noise(spread * 0.3), base - spread, base + spread)
    pts.push(parseFloat(v.toFixed(2)))
  }
  return pts
}
