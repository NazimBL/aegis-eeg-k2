import { create } from 'zustand'
import type { ConnectionState, SystemState, NarrativeState, EventSeverity } from '../types/states'
import type { BandsResponse, InsightResponse, NarrativeResponse, EventLogEntry } from '../types/sensor'
import { seedSparkline } from '../lib/mockData'

// ─── EDA / HR sparkline history ───────────────────────────────────────────────

export interface SparklineHistory {
  eda: number[]
  hr: number[]
}

// ─── Endpoint poll status ─────────────────────────────────────────────────────
// Tracks per-endpoint liveness for the header panel dots.

export type EndpointStatus = 'idle' | 'ok' | 'error'

export interface EndpointStatuses {
  raw: EndpointStatus
  bands: EndpointStatus
  insight: EndpointStatus
  narrative: EndpointStatus
}

// ─── Full store shape ─────────────────────────────────────────────────────────

export interface AegisState {
  // Connection
  connectionState: ConnectionState
  usingMockData: boolean

  // System state (from /eeg/insight)
  systemState: SystemState
  systemStateReason: string
  systemStateChangedAt: number | null

  // Raw EEG (from /eeg/raw)
  eegSamples: number[]          // rolling buffer — last N points for canvas

  // Bands (from /eeg/bands)
  bands: BandsResponse | null
  sparklines: SparklineHistory

  // Insight (from /eeg/insight)
  insight: InsightResponse | null

  // Narrative (from /eeg/narrative)
  narrative: NarrativeResponse | null
  narrativeState: NarrativeState
  narrativeReceivedAt: number | null

  // Event log
  eventLog: EventLogEntry[]

  // Endpoint statuses for header panel
  endpointStatuses: EndpointStatuses

  // ─── Actions ───────────────────────────────────────────────────────────────

  setConnectionState: (state: ConnectionState) => void
  switchToMock: () => void

  setSystemState: (state: SystemState, reason?: string) => void

  appendEEGSamples: (samples: number[]) => void

  setBands: (data: BandsResponse) => void

  setInsight: (data: InsightResponse) => void

  setNarrative: (data: NarrativeResponse | null) => void
  setNarrativeState: (state: NarrativeState) => void

  appendEvent: (severity: EventSeverity, message: string) => void

  setEndpointStatus: (endpoint: keyof EndpointStatuses, status: EndpointStatus) => void
}

// ─── Rolling EEG buffer size ──────────────────────────────────────────────────
// 50ms poll × 400 points = 20 seconds of visible history on the canvas.
const EEG_BUFFER_SIZE = 400
const EVENT_LOG_MAX = 20

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAegisStore = create<AegisState>((set, get) => ({
  // ── Initial state ──────────────────────────────────────────────────────────

  connectionState: 'AWAITING_SIGNAL',
  usingMockData: false,

  systemState: 'CALIBRATING',
  systemStateReason: 'initialising sensor baseline',
  systemStateChangedAt: null,

  eegSamples: [],

  bands: null,
  sparklines: {
    eda: seedSparkline(3.2, 1.5),
    hr:  seedSparkline(68, 8),
  },

  insight: null,

  narrative: null,
  narrativeState: 'LOADING',
  narrativeReceivedAt: null,

  eventLog: [],

  endpointStatuses: {
    raw:       'idle',
    bands:     'idle',
    insight:   'idle',
    narrative: 'idle',
  },

  // ── Actions ────────────────────────────────────────────────────────────────

  setConnectionState: (connectionState) => {
    set({ connectionState })
  },

  switchToMock: () => {
    set({ usingMockData: true })
  },

  setSystemState: (state, reason) => {
    const prev = get().systemState
    if (prev === state) return           // no redundant updates
    set({
      systemState: state,
      systemStateReason: reason ?? get().systemStateReason,
      systemStateChangedAt: Date.now(),
    })
  },

  appendEEGSamples: (samples) => {
    const current = get().eegSamples
    const next = [...current, ...samples]
    set({ eegSamples: next.length > EEG_BUFFER_SIZE ? next.slice(-EEG_BUFFER_SIZE) : next })
  },

  setBands: (data) => {
    const prev = get().sparklines
    // Append new EDA and HR to sparkline history, trim to 60 points
    const eda = [...prev.eda, data.body.eda].slice(-60)
    const hr  = [...prev.hr,  data.body.hr ].slice(-60)
    set({ bands: data, sparklines: { eda, hr } })
  },

  setInsight: (data) => {
    set({ insight: data })
    // Drive system state from insight — only valid non-OFFLINE states
    const { setSystemState } = get()
    setSystemState(data.state, data.reason)
  },

  setNarrative: (data) => {
    if (data === null) {
      set({ narrativeState: 'UNKNOWN' })
      return
    }
    set({
      narrative: data,
      narrativeState: 'ACTIVE',
      narrativeReceivedAt: Date.now(),
    })
  },

  setNarrativeState: (narrativeState) => {
    set({ narrativeState })
  },

  appendEvent: (severity, message) => {
    const entry: EventLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      severity,
      message,
      timestamp: Date.now(),
      decoded: false,
    }
    const current = get().eventLog
    // Newest at end; trim to max
    const next = [...current, entry].slice(-EVENT_LOG_MAX)
    set({ eventLog: next })
  },

  setEndpointStatus: (endpoint, status) => {
    set((state) => ({
      endpointStatuses: { ...state.endpointStatuses, [endpoint]: status },
    }))
  },
}))
