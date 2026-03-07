import { useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import { useBands } from './hooks/useBands'
import { useBandsStore } from './store/bandsStore'
import { getMockInsight } from './lib/mockData'
import './App.css'

const CHANNELS = ['TP9', 'AF7', 'AF8', 'TP10'] as const

const BAND_CONFIG = [
  { key: 'delta', greek: 'δ', label: 'Delta', hz: '0.5–4 Hz', desc: 'Deep sleep', color: '#818cf8' },
  { key: 'theta', greek: 'θ', label: 'Theta', hz: '4–8 Hz', desc: 'Drowsy', color: '#a78bfa' },
  { key: 'alpha', greek: 'α', label: 'Alpha', hz: '8–13 Hz', desc: 'Relaxed', color: '#34d399' },
  { key: 'beta', greek: 'β', label: 'Beta', hz: '13–30 Hz', desc: 'Focused', color: '#fbbf24' },
  { key: 'gamma', greek: 'γ', label: 'Gamma', hz: '30–45 Hz', desc: 'Cognitive load', color: '#f87171' },
] as const

const STATE_COLORS: Record<string, string> = {
  STABLE: '#34d399',
  WATCH: '#fbbf24',
  CRITICAL: '#f87171',
  CALIBRATING: '#818cf8',
}

// ── Band bar with GSAP animation ───────────────────────────────────────────────
function BandBar({ band, value, max }: {
  band: typeof BAND_CONFIG[number]
  value: number
  max: number
}) {
  const fillRef = useRef<HTMLDivElement>(null)
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0

  useEffect(() => {
    if (fillRef.current) {
      gsap.to(fillRef.current, { width: `${pct}%`, duration: 0.55, ease: 'power2.out' })
    }
  }, [pct])

  return (
    <div className="band-row">
      <div className="band-meta">
        <span className="band-greek" style={{ color: band.color }}>{band.greek}</span>
        <div className="band-text">
          <span className="band-label">{band.label}</span>
          <span className="band-sub">{band.hz} · {band.desc}</span>
        </div>
      </div>
      <div className="band-track">
        <div ref={fillRef} className="band-fill" style={{ backgroundColor: band.color }} />
      </div>
      <span className="band-value">{value.toFixed(2)}</span>
    </div>
  )
}

// ── Main dashboard ─────────────────────────────────────────────────────────────
export default function App() {
  const { channel, setChannel } = useBandsStore()
  const { bands, isLive } = useBands(channel)
  const insight = getMockInsight()

  const values = BAND_CONFIG.map(b => bands[b.key] ?? 0)
  const max = Math.max(...values, 0.01)

  // mount entrance animation
  const cardRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    gsap.fromTo(
      cardRef.current,
      { opacity: 0, y: 32 },
      { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' },
    )
  }, [])

  return (
    <div className="aegis-root">
      {/* ── header ── */}
      <header className="aegis-header">
        <div className="header-brand">
          <div className="brand-dot" />
          <span className="brand-name">AEGIS</span>
        </div>
        <h1 className="header-title">Brain State Monitor</h1>
        <div className={`live-pill ${isLive ? 'live' : 'mock'}`}>
          <span className="live-dot" />
          {isLive ? 'LIVE' : 'MOCK'}
        </div>
      </header>

      {/* ── state badge ── */}
      <div className="insight-row">
        <div
          className="insight-badge"
          style={{ borderColor: STATE_COLORS[insight.state] ?? '#818cf8', color: STATE_COLORS[insight.state] }}
        >
          <span className="insight-state">{insight.state}</span>
          <span className="insight-conf">{(insight.confidence * 100).toFixed(0)}% confidence</span>
        </div>
        <span className="insight-hint">
          {channel} · {isLive ? 'Real EEG data' : 'Simulated data — start Mind Monitor to go live'}
        </span>
      </div>

      {/* ── channel tabs ── */}
      <div className="channel-row">
        {CHANNELS.map(ch => (
          <button
            key={ch}
            className={`channel-btn ${ch === channel ? 'active' : ''}`}
            onClick={() => setChannel(ch)}
          >
            {ch}
          </button>
        ))}
      </div>

      {/* ── band card ── */}
      <div ref={cardRef} className="bands-card">
        <div className="bands-card-header">
          <span className="card-title">Band Power</span>
          <span className="card-unit">µV²/Hz</span>
        </div>
        <div className="bands-list">
          {BAND_CONFIG.map(band => (
            <BandBar
              key={band.key}
              band={band}
              value={bands[band.key] ?? 0}
              max={max}
            />
          ))}
        </div>
      </div>

      <p className="aegis-footer">
        Muse 2 · 256 Hz · Welch PSD · MIT Media Lab Hackathon 2026
      </p>
    </div>
  )
}
