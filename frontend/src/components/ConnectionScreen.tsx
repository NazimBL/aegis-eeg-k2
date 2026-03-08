import { useEffect, useRef, useState } from 'react'
import { useAegisStore } from '../store/aegisStore'
import { scrambleText } from '../lib/textScramble'

const LINES_SIGNAL_LOST = [
  '> AEGIS // システム状態',
  '> SENSOR LINK: DISCONNECTED',
  '> AWAITING SIGNAL...',
  '> 接続待機中',
  '> RUNNING ON SIMULATED DATA',
  '> シミュレーションモード',
]

const LINES_CONNECTING = [
  '> AEGIS // システム状態',
  '> CONNECTING TO SENSOR...',
  '> 接続中...',
]

type OverlayLines = typeof LINES_SIGNAL_LOST

export function ConnectionScreen() {
  const connectionState    = useAegisStore(s => s.connectionState)
  const setConnectionState = useAegisStore(s => s.setConnectionState)

  const [lines, setLines]         = useState<string[]>([])
  const [visible, setVisible]     = useState(false)
  const [showContinue, setShowContinue] = useState(false)

  const shouldShow =
    connectionState === 'AWAITING_SIGNAL' ||
    connectionState === 'CONNECTING'      ||
    connectionState === 'SIGNAL_LOST'

  function advance() {
    setConnectionState('CALIBRATING')
  }

  useEffect(() => {
    if (!shouldShow) {
      setVisible(false)
      setShowContinue(false)
      return
    }

    setVisible(true)
    setShowContinue(false)

    const target: OverlayLines =
      connectionState === 'CONNECTING' ? LINES_CONNECTING : LINES_SIGNAL_LOST

    setLines(Array(target.length).fill(''))

    let cancelled = false
    const cleanups: (() => void)[] = []
    let delay = 0

    // Decode each line sequentially
    target.forEach((line, i) => {
      const timer = window.setTimeout(() => {
        if (cancelled) return
        const cancel = scrambleText(
          line,
          600,
          (frame) => {
            if (cancelled) return
            setLines(prev => {
              const next = [...prev]
              next[i] = frame
              return next
            })
          }
        )
        cleanups.push(cancel)
      }, delay)

      cleanups.push(() => window.clearTimeout(timer))
      delay += 750
    })

    // All lines finish at: (n-1)*750 + 600ms decode
    const allDoneAt = (target.length - 1) * 750 + 600

    // Show "CONTINUE" link right when lines finish
    const continueTimer = window.setTimeout(() => {
      if (!cancelled) setShowContinue(true)
    }, allDoneAt + 200)
    cleanups.push(() => window.clearTimeout(continueTimer))

    // Auto-advance after lines finish + 2s pause (only for SIGNAL_LOST)
    if (connectionState === 'SIGNAL_LOST') {
      const autoTimer = window.setTimeout(() => {
        if (!cancelled) advance()
      }, allDoneAt + 2000)
      cleanups.push(() => window.clearTimeout(autoTimer))
    }

    return () => {
      cancelled = true
      cleanups.forEach(fn => fn())
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow, connectionState === 'CONNECTING'])

  if (!visible) return null

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center"
      style={{ backgroundColor: 'rgba(8, 12, 20, 0.97)' }}
    >
      <div className="absolute top-0 left-0 right-0 h-px" style={{ background: '#1a2540' }} />

      <div className="w-full max-w-lg px-8">
        {/* Decoded lines */}
        <div className="font-mono text-sm leading-relaxed mb-4" style={{ color: '#4d9fff' }}>
          {lines.map((line, i) => (
            <div
              key={i}
              className="mb-1 min-h-[1.5em]"
              style={{
                opacity: line.includes('中') || line.includes('モード') || line.includes('待機') ? 0.5 : 1,
              }}
            >
              {line || '\u00a0'}
            </div>
          ))}
        </div>

        {/* Continue link — appears after decode finishes */}
        {showContinue ? (
          <button
            onClick={advance}
            className="font-mono text-sm mt-1"
            style={{ color: '#5a7a9e', letterSpacing: '0.05em' }}
            onMouseEnter={e => (e.currentTarget.style.color = '#4d9fff')}
            onMouseLeave={e => (e.currentTarget.style.color = '#5a7a9e')}
          >
            {'> CONTINUE WITH SIMULATED DATA →'}
          </button>
        ) : (
          <div className="font-mono text-sm mt-1" style={{ color: '#4d9fff' }}>
            <span className="aegis-cursor">_</span>
          </div>
        )}
      </div>

      <div
        className="absolute bottom-4 right-6 font-mono text-xs"
        style={{ color: '#2a3f5a' }}
      >
        AEGIS V1.0
      </div>
    </div>
  )
}
