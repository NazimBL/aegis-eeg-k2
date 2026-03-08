// Connection lifecycle — tracks the backend link state
export type ConnectionState =
  | 'AWAITING_SIGNAL'   // before /health is sent
  | 'CONNECTING'        // /health request in flight
  | 'CALIBRATING'       // /health ok, sensors initialising
  | 'LIVE'              // all polls running
  | 'SIGNAL_LOST'       // was live, connection dropped

// Hero card system state
export type SystemState =
  | 'STABLE'
  | 'WATCH'
  | 'CRITICAL'
  | 'CALIBRATING'
  | 'OFFLINE'

// Band fill zone — determines bar color and animation
export type BandZone =
  | 'LOW'       // 0–40%
  | 'NORMAL'    // 40–70%
  | 'ELEVATED'  // 70–85%
  | 'CRITICAL'  // 85–100%
  | 'NO_SIGNAL'

// EEG waveform render state
export type WaveformState =
  | 'NORMAL'
  | 'ELEVATED'
  | 'ARTIFACT'
  | 'NO_SIGNAL'

// LLM narrative card state
export type NarrativeState =
  | 'LOADING'   // first poll not yet returned
  | 'UNKNOWN'   // signal too weak or endpoint unavailable
  | 'ACTIVE'    // LLM response received
  | 'STALE'     // last reading older than 60s

// Event log entry severity
export type EventSeverity =
  | 'ROUTINE'    // dim white, prefix ">"
  | 'ATTENTION'  // amber, prefix "!"
  | 'CRITICAL'   // red, prefix "!!"
  | 'ACTION'     // blue, prefix "●"
  | 'RESOLVED'   // green, prefix "✓"
