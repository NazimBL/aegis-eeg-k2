import { useAegisStore } from '../store/aegisStore'
import type { EndpointStatuses } from '../store/aegisStore'

// ─── Inline SVG icons ─────────────────────────────────────────────────────────

function HexagonIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none">
      <path
        d="M7 1L12.196 4V10L7 13L1.804 10V4L7 1Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function StarIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none">
      <path
        d="M7 1L8.545 5.327H13.118L9.386 7.946L10.931 12.273L7 9.654L3.069 12.273L4.614 7.946L0.882 5.327H5.455L7 1Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BrainSparkIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none">
      <path
        d="M7 2C5.343 2 4 3.343 4 5C4 5.552 4.15 6.07 4.414 6.516L2 9H5L4 12L8 8H6C6.37 7.56 6.605 6.998 6.605 6.386"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 2C8.657 2 10 3.343 10 5C10 6.657 8.657 8 7 8"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <circle cx="11" cy="3" r="1" fill="currentColor" />
    </svg>
  )
}

// ─── Connection state dot ─────────────────────────────────────────────────────

const CONNECTION_DOT: Record<string, string> = {
  AWAITING_SIGNAL: '#4b5563',
  CONNECTING:      '#60a5fa',
  CALIBRATING:     '#60a5fa',
  LIVE:            '#4ade80',
  SIGNAL_LOST:     '#f87171',
}

const CONNECTION_LABEL: Record<string, string> = {
  AWAITING_SIGNAL: 'AWAITING',
  CONNECTING:      'CONNECTING',
  CALIBRATING:     'CALIBRATING',
  LIVE:            'LIVE',
  SIGNAL_LOST:     'SIGNAL LOST',
}

// ─── Endpoint row entry ───────────────────────────────────────────────────────

interface EndpointEntryProps {
  icon: React.ReactNode
  path: string
  desc: string
  rate: string
  status: 'idle' | 'ok' | 'error'
}

function EndpointEntry({ icon, path, desc, rate, status }: EndpointEntryProps) {
  const dotColor =
    status === 'ok'    ? '#4ade80' :
    status === 'error' ? '#f87171' :
                         '#2a3f5a'

  return (
    <div className="flex items-center gap-2 font-mono" style={{ color: '#5a7a9e' }}>
      <span style={{ color: '#4d9fff' }}>{icon}</span>
      <span style={{ color: '#e2eaf5', fontSize: '0.65rem' }}>{path}</span>
      <span style={{ fontSize: '0.6rem' }}>{desc}</span>
      <span style={{ color: '#2a3f5a', fontSize: '0.6rem' }}>{rate}</span>
      <span
        className="rounded-full flex-shrink-0"
        style={{
          width: 5,
          height: 5,
          backgroundColor: dotColor,
          boxShadow: status === 'ok' ? `0 0 4px ${dotColor}` : 'none',
        }}
      />
    </div>
  )
}

// ─── Header ───────────────────────────────────────────────────────────────────

export function Header() {
  const connectionState   = useAegisStore(s => s.connectionState)
  const endpointStatuses  = useAegisStore(s => s.endpointStatuses) as EndpointStatuses

  const dotColor = CONNECTION_DOT[connectionState] ?? '#4b5563'
  const stateLabel = CONNECTION_LABEL[connectionState] ?? connectionState

  return (
    <header
      className="w-full font-mono"
      style={{
        backgroundColor: '#0d1320',
        borderBottom: '1px solid #1a2540',
        padding: '10px 20px 8px',
      }}
    >
      {/* ── LINE 1 ── */}
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-3">
          <span
            className="font-display tracking-wider"
            style={{ color: '#e2eaf5', fontSize: '1.4rem', letterSpacing: '0.15em' }}
          >
            AEGIS
          </span>
          <span style={{ color: '#2a3f5a', fontSize: '0.65rem' }}>
            // システム状態
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span
              className="rounded-full flex-shrink-0"
              style={{
                width: 6,
                height: 6,
                backgroundColor: dotColor,
                boxShadow: `0 0 6px ${dotColor}`,
              }}
            />
            <span style={{ color: dotColor, fontSize: '0.65rem', letterSpacing: '0.1em' }}>
              {stateLabel}
            </span>
          </div>
          <span style={{ color: '#2a3f5a', fontSize: '0.6rem' }}>V1.0</span>
        </div>
      </div>

      {/* ── LINE 2 — Endpoint panel ── */}
      <div className="flex items-center gap-6 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span style={{ color: '#e2eaf5', fontSize: '0.65rem', letterSpacing: '0.12em' }}>
            AI × HARDWARE
          </span>
          <span style={{ color: '#2a3f5a', fontSize: '0.6rem' }}>
            AIとハードウェア
          </span>
        </div>

        <div
          className="flex-1 min-w-0"
          style={{
            borderLeft: '1px solid #1a2540',
            paddingLeft: '1rem',
            display: 'flex',
            gap: '1.5rem',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <EndpointEntry
            icon={<HexagonIcon />}
            path="/eeg/raw"
            desc="waveform"
            rate="50ms"
            status={endpointStatuses.raw}
          />
          <EndpointEntry
            icon={<HexagonIcon />}
            path="/eeg/bands"
            desc="band power"
            rate="500ms"
            status={endpointStatuses.bands}
          />
          <EndpointEntry
            icon={<StarIcon />}
            path="/eeg/insight"
            desc="AI state"
            rate="5s"
            status={endpointStatuses.insight}
          />
          <EndpointEntry
            icon={<BrainSparkIcon />}
            path="/eeg/narrative"
            desc="LLM"
            rate="15s"
            status={endpointStatuses.narrative}
          />
        </div>
      </div>
    </header>
  )
}
