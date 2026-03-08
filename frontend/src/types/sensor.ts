// TODO: verify with backend developer before integration
// All shapes below are assumed from PRD endpoint descriptions.

// GET /health
export interface HealthResponse {
  status: 'ok' | 'error'
  timestamp: number
}

// GET /eeg/raw — polled every 50ms
// Returns a short buffer of voltage samples for the current window.
export interface RawEEGResponse {
  // TODO: verify with backend developer before integration
  samples: number[]        // voltage values, roughly -150 to +150 µV
  timestamp: number        // unix ms
  channel: string          // e.g. "Fp1"
}

// GET /eeg/bands — polled every 500ms
// Band power percentages + biometric values.
export interface BandsResponse {
  // TODO: verify with backend developer before integration
  mind: {
    delta: number    // 0–100
    theta: number
    alpha: number
    beta: number
    gamma: number
    composite: number  // single 0–100 value driving the MIND card
  }
  body: {
    eda: number        // electrodermal activity, µS, 0–20
    hr: number         // heart rate, BPM
    temp: number       // skin temperature, °C
    composite: number  // single 0–100 value driving the BODY card
  }
  environment: {
    accel_x: number    // accelerometer, -2g to +2g
    accel_y: number
    accel_z: number
    composite: number  // single 0–100 value driving the ENVIRONMENT card
  }
  timestamp: number
}

// GET /eeg/insight — polled every 5000ms
// AI-classified system state label.
export interface InsightResponse {
  // TODO: verify with backend developer before integration
  state: 'STABLE' | 'WATCH' | 'CRITICAL' | 'CALIBRATING' | 'OFFLINE'
  reason: string      // e.g. "cognitive strain rising"
  confidence: number  // 0–1
  timestamp: number
}

// GET /eeg/narrative — polled every 15000ms
// LLM-generated human-readable interpretation from Anthropic backend.
export interface NarrativeResponse {
  // TODO: verify with backend developer before integration
  text: string        // e.g. "Your body looked focused, not stressed."
  timestamp: number
  model: string       // e.g. "claude-3-5-sonnet"
}

// Internal event log entry (never from API — generated client-side)
export interface EventLogEntry {
  id: string
  severity: import('./states').EventSeverity
  message: string
  timestamp: number
  decoded: boolean    // false until cipher animation completes
}
