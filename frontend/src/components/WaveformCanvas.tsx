import { useEffect, useRef } from 'react'
import { useAegisStore } from '../store/aegisStore'
import { SYSTEM_STATE_META } from '../lib/systemStates'

export function WaveformCanvas() {
  const eegSamples  = useAegisStore(s => s.eegSamples)
  const systemState = useAegisStore(s => s.systemState)
  const canvasRef   = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const waveColor = SYSTEM_STATE_META[systemState].hex

  // Keep canvas dimensions in sync with its container
  useEffect(() => {
    const canvas    = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ro = new ResizeObserver(() => {
      canvas.width  = container.clientWidth
      canvas.height = container.clientHeight
    })
    ro.observe(container)
    canvas.width  = container.clientWidth
    canvas.height = container.clientHeight

    return () => ro.disconnect()
  }, [])

  // Draw on every sample update
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width
    const H = canvas.height
    if (W === 0 || H === 0) return

    ctx.clearRect(0, 0, W, H)

    // No signal state: flat dashed line
    if (eegSamples.length === 0) {
      ctx.beginPath()
      ctx.setLineDash([6, 4])
      ctx.strokeStyle = '#2a3f5a'
      ctx.lineWidth = 1
      ctx.moveTo(0, H / 2)
      ctx.lineTo(W, H / 2)
      ctx.stroke()
      ctx.setLineDash([])
      return
    }

    ctx.setLineDash([])

    // Faint centerline
    ctx.beginPath()
    ctx.strokeStyle = '#1a2540'
    ctx.lineWidth = 0.5
    ctx.moveTo(0, H / 2)
    ctx.lineTo(W, H / 2)
    ctx.stroke()

    // Waveform — draw all samples across the full width
    const n = eegSamples.length
    const maxAmp = 150          // expected µV range

    // Subtle glow pass (wider, more transparent)
    ctx.beginPath()
    ctx.strokeStyle = waveColor + '30'
    ctx.lineWidth = 3
    eegSamples.forEach((v, i) => {
      const x = (i / (n - 1)) * W
      const y = H / 2 - (v / maxAmp) * (H / 2 * 0.75)
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    })
    ctx.stroke()

    // Main waveform line
    ctx.beginPath()
    ctx.strokeStyle = waveColor
    ctx.lineWidth = 1.2
    eegSamples.forEach((v, i) => {
      const x = (i / (n - 1)) * W
      const y = H / 2 - (v / maxAmp) * (H / 2 * 0.75)
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    })
    ctx.stroke()

  }, [eegSamples, waveColor])

  const noSignal = eegSamples.length === 0

  return (
    <div
      className="relative flex flex-col h-full min-h-0 overflow-hidden"
      style={{
        backgroundColor: '#0d1320',
        border: '1px solid #1a2540',
        boxShadow: 'inset 0 1px 0 rgba(77,159,255,0.08)',
      }}
    >
      {/* Label */}
      <div
        className="flex items-center justify-between px-3 pt-2.5 pb-1 flex-shrink-0"
        style={{ borderBottom: '1px solid #1a2540' }}
      >
        <span className="font-mono" style={{ color: '#5a7a9e', fontSize: '0.6rem' }}>
          EEG // 脳波
        </span>
        {noSignal && (
          <span className="font-mono" style={{ color: '#2a3f5a', fontSize: '0.55rem' }}>
            SIGNAL ABSENT
          </span>
        )}
        {!noSignal && (
          <span className="font-mono" style={{ color: waveColor, fontSize: '0.55rem', opacity: 0.6 }}>
            {systemState}
          </span>
        )}
      </div>

      {/* Canvas fill */}
      <div ref={containerRef} className="flex-1 relative" style={{ minHeight: 60 }}>
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            display: 'block',
          }}
        />
      </div>
    </div>
  )
}
