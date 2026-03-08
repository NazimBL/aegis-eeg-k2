import { useEffect, useState } from 'react'
import { useAegisStore } from '../store/aegisStore'
import { useTextScramble } from '../lib/textScramble'

function formatAge(ts: number): string {
  const diffMs  = Date.now() - ts
  const diffSecs = Math.floor(diffMs / 1000)
  const mins = Math.floor(diffSecs / 60)
  const secs = diffSecs % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} AGO`
}

// Re-renders the age string every 5s so timestamp stays accurate
function useAgeString(ts: number | null): string {
  const [age, setAge] = useState('')
  useEffect(() => {
    if (!ts) return
    const update = () => setAge(formatAge(ts))
    update()
    const id = setInterval(update, 5000)
    return () => clearInterval(id)
  }, [ts])
  return age
}

export function StressTestCard() {
  const narrativeState     = useAegisStore(s => s.narrativeState)
  const narrative          = useAegisStore(s => s.narrative)
  const narrativeReceivedAt = useAegisStore(s => s.narrativeReceivedAt)

  const ageString = useAgeString(narrativeReceivedAt)

  // The text that feeds the cipher decoder.
  // For LOADING / UNKNOWN we show static terminal lines without decoding.
  const activeText = narrative?.text ?? ''
  const { displayText, isDecoding } = useTextScramble(
    activeText,
    800,                           // 800ms minimum per PRD
    narrativeState === 'ACTIVE' || narrativeState === 'STALE'
  )

  // Determine what to show
  type ContentMode = 'loading' | 'unknown' | 'text'
  const mode: ContentMode =
    narrativeState === 'LOADING'  ? 'loading' :
    narrativeState === 'UNKNOWN'  ? 'unknown' :
    'text'

  const isStale = narrativeState === 'STALE'

  return (
    <div
      className="relative flex flex-col p-5 h-full min-h-0 overflow-hidden"
      style={{
        backgroundColor: '#0d1320',
        border: '1px solid #1a2540',
        boxShadow: 'inset 0 1px 0 rgba(77,159,255,0.08)',
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle top highlight */}
      <div
        className="absolute top-0 left-0 right-0 h-px"
        style={{ background: 'rgba(77,159,255,0.10)' }}
      />

      {/* Card header */}
      <div className="mb-4">
        <div
          className="font-mono tracking-widest mb-1"
          style={{ color: '#4d9fff', fontSize: '0.75rem', letterSpacing: '0.2em' }}
        >
          STRESS TEST
        </div>
        <div className="flex items-center gap-2">
          <span
            className="font-mono"
            style={{ color: '#2a3f5a', fontSize: '0.6rem' }}
          >
            // anthropic LLM interpretation
          </span>
          <span
            className="font-mono"
            style={{ color: '#2a3f5a', fontSize: '0.55rem' }}
          >
            LLM解析
          </span>
        </div>
      </div>

      {/* ── Content area ── */}
      <div className="flex-1 flex flex-col justify-center">

        {mode === 'loading' && (
          <div className="font-mono" style={{ color: '#5a7a9e' }}>
            <div style={{ fontSize: '0.7rem', marginBottom: '0.4rem' }}>
              {'> RUNNING STRESS TEST...'}
            </div>
            <div style={{ fontSize: '0.65rem', color: '#2a3f5a' }}>
              ストレステスト実行中
            </div>
            <div className="mt-3 animate-pulse" style={{ fontSize: '0.6rem', color: '#2a3f5a' }}>
              _
            </div>
          </div>
        )}

        {mode === 'unknown' && (
          <div className="font-mono" style={{ opacity: 0.5 }}>
            <div style={{ color: '#5a7a9e', fontSize: '0.7rem', marginBottom: '0.3rem' }}>
              {'> INSUFFICIENT SIGNAL TO INTERPRET'}
            </div>
            <div style={{ color: '#5a7a9e', fontSize: '0.7rem', marginBottom: '0.4rem' }}>
              {'> AWAITING READABLE STATE...'}
            </div>
            <div style={{ color: '#2a3f5a', fontSize: '0.65rem' }}>
              読取不能 — データ不足
            </div>
          </div>
        )}

        {mode === 'text' && (
          <div>
            <p
              className="font-mono leading-relaxed"
              style={{
                color: isDecoding ? '#5a7a9e' : '#e2eaf5',
                fontSize: '0.8rem',
                transition: 'color 0.3s',
                letterSpacing: '0.01em',
              }}
            >
              {displayText || '\u00a0'}
            </p>
          </div>
        )}
      </div>

      {/* ── Footer ── */}
      <div
        className="font-mono pt-3 flex items-end justify-between"
        style={{ borderTop: '1px solid #1a2540', marginTop: '1rem' }}
      >
        {isStale && narrativeReceivedAt ? (
          <span style={{ color: '#fb923c', fontSize: '0.6rem' }}>
            {'> LAST READING: '}{ageString}
          </span>
        ) : (
          <span style={{ color: '#2a3f5a', fontSize: '0.6rem' }}>
            {narrativeState === 'ACTIVE' ? '> SIGNAL ACTIVE' : '\u00a0'}
          </span>
        )}

        {narrativeReceivedAt && mode === 'text' && (
          <span style={{ color: '#2a3f5a', fontSize: '0.55rem' }}>
            {new Date(narrativeReceivedAt).toTimeString().slice(0, 8)}
          </span>
        )}
      </div>
    </div>
  )
}
