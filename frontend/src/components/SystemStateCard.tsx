import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useAegisStore } from '../store/aegisStore'
import { SYSTEM_STATE_META } from '../lib/systemStates'
import { useTextScramble } from '../lib/textScramble'
import { CALIBRATION_TIMEOUT_MS, CALIBRATION_SKIP_SHOW_MS } from '../config'
import type { SystemState } from '../types/states'

function formatTimestamp(ts: number | null): string {
  if (!ts) return '---'
  const d = new Date(ts)
  return d.toTimeString().slice(0, 8)
}

// Rotating arc spinner for CALIBRATING state
function CalibrationSpinner() {
  return (
    <div className="flex items-center gap-2">
      <svg
        className="animate-spin"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
      >
        <circle
          cx="8" cy="8" r="6"
          stroke="#60a5fa"
          strokeWidth="1.5"
          strokeOpacity="0.2"
        />
        <path
          d="M8 2A6 6 0 0 1 14 8"
          stroke="#60a5fa"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="font-mono" style={{ color: '#60a5fa', fontSize: '0.6rem' }}>
        SENSOR INIT
      </span>
    </div>
  )
}

// Neon flicker keyframes — injected once per page
const FLICKER_STYLE = `
@keyframes aegis-flicker {
  0%   { opacity: 1; }
  5%   { opacity: 0.6; }
  10%  { opacity: 1; }
  15%  { opacity: 0.5; }
  20%  { opacity: 1; }
  85%  { opacity: 1; }
  90%  { opacity: 0.7; }
  95%  { opacity: 1; }
  100% { opacity: 1; }
}
.aegis-neon-flicker {
  animation: aegis-flicker 0.6s ease-in-out forwards;
}
`

let flickerStyleInjected = false
function injectFlickerStyle() {
  if (flickerStyleInjected) return
  const el = document.createElement('style')
  el.textContent = FLICKER_STYLE
  document.head.appendChild(el)
  flickerStyleInjected = true
}

export function SystemStateCard() {
  const connectionState      = useAegisStore(s => s.connectionState)
  const systemState          = useAegisStore(s => s.systemState)
  const systemStateReason    = useAegisStore(s => s.systemStateReason)
  const systemStateChangedAt = useAegisStore(s => s.systemStateChangedAt)
  const setConnectionState   = useAegisStore(s => s.setConnectionState)
  const setSystemState       = useAegisStore(s => s.setSystemState)
  const appendEvent          = useAegisStore(s => s.appendEvent)

  const meta = SYSTEM_STATE_META[systemState]
  const isCalibrating = connectionState === 'CALIBRATING'

  // Cipher decode on every state change
  const { displayText: stateLabel } = useTextScramble(meta.label, 700)

  // Flicker on state change
  const labelRef   = useRef<HTMLDivElement>(null)
  const prevState  = useRef<SystemState>(systemState)
  const [flickerKey, setFlickerKey] = useState(0)

  useEffect(() => {
    injectFlickerStyle()
  }, [])

  useEffect(() => {
    if (prevState.current !== systemState && labelRef.current) {
      labelRef.current.classList.remove('aegis-neon-flicker')
      void labelRef.current.offsetWidth  // reflow to restart animation
      labelRef.current.classList.add('aegis-neon-flicker')
      setFlickerKey(k => k + 1)
      prevState.current = systemState
    }
  }, [systemState])

  // Background glow GSAP tween — animates smoothly between state colors
  const glowRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!glowRef.current) return
    gsap.to(glowRef.current, {
      boxShadow: `inset 0 0 60px 0 ${meta.hex}12, 0 0 0 1px #1a2540`,
      duration: 0.8,
      ease: 'power2.out',
    })
  }, [meta.hex])

  // ── Calibration timer ──────────────────────────────────────────────────────
  const [showSkip, setShowSkip] = useState(false)

  useEffect(() => {
    if (!isCalibrating) {
      setShowSkip(false)
      return
    }

    const skipTimer = window.setTimeout(() => setShowSkip(true), CALIBRATION_SKIP_SHOW_MS)
    const liveTimer = window.setTimeout(() => {
      appendEvent('ACTION', 'CALIBRATION COMPLETE — SENSOR LINK ACTIVE')
      setSystemState('STABLE', 'baseline cognitive rhythm')
      setConnectionState('LIVE')
    }, CALIBRATION_TIMEOUT_MS)

    return () => {
      window.clearTimeout(skipTimer)
      window.clearTimeout(liveTimer)
    }
  }, [isCalibrating, appendEvent, setSystemState, setConnectionState])

  function handleSkip() {
    appendEvent('ACTION', 'CALIBRATION SKIPPED — GOING LIVE')
    setSystemState('STABLE', 'baseline cognitive rhythm')
    setConnectionState('LIVE')
  }

  return (
    <div
      ref={glowRef}
      className="relative flex flex-col p-5 h-full min-h-0 overflow-hidden"
      style={{
        backgroundColor: '#0d1320',
        border: '1px solid #1a2540',
        boxShadow: `inset 0 0 60px 0 ${meta.hex}12, 0 0 0 1px #1a2540`,
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle top highlight */}
      <div
        className="absolute top-0 left-0 right-0 h-px"
        style={{ background: 'rgba(77,159,255,0.10)' }}
      />

      {/* Card label */}
      <div
        className="font-mono mb-4"
        style={{ color: '#2a3f5a', fontSize: '0.6rem', letterSpacing: '0.15em' }}
      >
        SYSTEM STATE // システム状態
      </div>

      {/* Calibrating spinner */}
      {isCalibrating && (
        <div className="mb-3">
          <CalibrationSpinner />
        </div>
      )}

      {/* State label — cipher decodes on every change */}
      <div
        ref={labelRef}
        className="font-mono mb-2"
        style={{
          color: meta.hex,
          fontSize: '2.4rem',
          letterSpacing: '0.12em',
          lineHeight: 1,
          textShadow: `0 0 20px ${meta.hex}60`,
          fontVariantNumeric: 'tabular-nums',
          minHeight: '2.6rem',
        }}
        key={flickerKey}
      >
        {stateLabel}
      </div>

      {/* Reason sub-label */}
      <div
        className="font-mono mb-auto"
        style={{ color: '#5a7a9e', fontSize: '0.65rem', letterSpacing: '0.05em' }}
      >
        {systemStateReason || '\u00a0'}
      </div>

      {/* Skip calibration link */}
      {isCalibrating && showSkip && (
        <button
          onClick={handleSkip}
          className="font-mono text-left mt-3 mb-2"
          style={{
            color: '#5a7a9e',
            fontSize: '0.6rem',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
          }}
          onMouseEnter={e => (e.currentTarget.style.color = '#4d9fff')}
          onMouseLeave={e => (e.currentTarget.style.color = '#5a7a9e')}
        >
          SKIP CALIBRATION →
        </button>
      )}

      {/* Timestamp */}
      <div
        className="font-mono pt-3 flex items-center justify-between"
        style={{ borderTop: '1px solid #1a2540', marginTop: isCalibrating ? 0 : 'auto' }}
      >
        <span style={{ color: '#2a3f5a', fontSize: '0.55rem' }}>LAST CHANGE</span>
        <span style={{ color: '#5a7a9e', fontSize: '0.6rem' }}>
          {formatTimestamp(systemStateChangedAt)}
        </span>
      </div>
    </div>
  )
}
