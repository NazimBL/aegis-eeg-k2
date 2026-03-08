import { useEffect, useRef } from 'react'
import { useAegisStore } from '../store/aegisStore'

// ─── Tiny sparkline canvas ────────────────────────────────────────────────────

interface SparklineProps {
  data: number[]
  color: string
  width?: number
  height?: number
}

function Sparkline({ data, color, width = 60, height = 20 }: SparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || data.length < 2) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width
    const H = canvas.height
    ctx.clearRect(0, 0, W, H)

    const min = Math.min(...data)
    const max = Math.max(...data)
    const range = max - min || 1

    // Glow pass
    ctx.beginPath()
    ctx.strokeStyle = color + '30'
    ctx.lineWidth = 2.5
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * W
      const y = H - ((v - min) / range) * H * 0.8 - H * 0.1
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    })
    ctx.stroke()

    // Main line
    ctx.beginPath()
    ctx.strokeStyle = color
    ctx.lineWidth = 1
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * W
      const y = H - ((v - min) / range) * H * 0.8 - H * 0.1
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    })
    ctx.stroke()
  }, [data, color])

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{ width, height, display: 'block' }}
    />
  )
}

// ─── Single metric row ────────────────────────────────────────────────────────

interface MetricRowProps {
  label: string
  labelJp: string
  value: string
  unit: string
  sparkData?: number[]
  sparkColor?: string
}

function MetricRow({ label, labelJp, value, unit, sparkData, sparkColor }: MetricRowProps) {
  return (
    <div
      className="px-3 py-2.5 flex-1"
      style={{ borderBottom: '1px solid #1a2540' }}
    >
      <div className="flex items-start justify-between mb-1">
        <div>
          <span
            className="font-mono block"
            style={{ color: '#5a7a9e', fontSize: '0.55rem', letterSpacing: '0.15em' }}
          >
            {label}
          </span>
          <span
            className="font-mono block"
            style={{ color: '#2a3f5a', fontSize: '0.5rem' }}
          >
            {labelJp}
          </span>
        </div>
        {sparkData && sparkColor && (
          <Sparkline data={sparkData} color={sparkColor} />
        )}
      </div>
      <div className="flex items-end gap-1">
        <span
          className="font-mono"
          style={{ color: '#e2eaf5', fontSize: '1.1rem', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}
        >
          {value}
        </span>
        <span
          className="font-mono mb-px"
          style={{ color: '#5a7a9e', fontSize: '0.6rem' }}
        >
          {unit}
        </span>
      </div>
    </div>
  )
}

// ─── BiometricStrip ───────────────────────────────────────────────────────────

export function BiometricStrip() {
  const bands     = useAegisStore(s => s.bands)
  const sparklines = useAegisStore(s => s.sparklines)

  const eda  = bands?.body.eda  ?? null
  const hr   = bands?.body.hr   ?? null
  const temp = bands?.body.temp ?? null

  return (
    <div
      className="flex flex-col h-full min-h-0 overflow-hidden"
      style={{
        backgroundColor: '#0d1320',
        border: '1px solid #1a2540',
        boxShadow: 'inset 0 1px 0 rgba(77,159,255,0.08)',
      }}
    >
      {/* Card label */}
      <div
        className="px-3 pt-2.5 pb-1.5 flex-shrink-0"
        style={{ borderBottom: '1px solid #1a2540' }}
      >
        <span className="font-mono" style={{ color: '#5a7a9e', fontSize: '0.6rem' }}>
          BIOMETRICS
        </span>
      </div>

      {/* EDA */}
      <MetricRow
        label="EDA"
        labelJp="皮膚電気活動"
        value={eda !== null ? eda.toFixed(1) : '---'}
        unit="µS"
        sparkData={sparklines.eda}
        sparkColor="#60a5fa"
      />

      {/* HR */}
      <MetricRow
        label="HR"
        labelJp="心拍数"
        value={hr !== null ? String(hr) : '---'}
        unit="BPM"
        sparkData={sparklines.hr}
        sparkColor="#f87171"
      />

      {/* TEMP — no sparkline */}
      <div className="px-3 py-2.5 flex-1">
        <div className="mb-1">
          <span
            className="font-mono block"
            style={{ color: '#5a7a9e', fontSize: '0.55rem', letterSpacing: '0.15em' }}
          >
            TEMP
          </span>
          <span
            className="font-mono block"
            style={{ color: '#2a3f5a', fontSize: '0.5rem' }}
          >
            体温
          </span>
        </div>
        <div className="flex items-end gap-1">
          <span
            className="font-mono"
            style={{ color: '#e2eaf5', fontSize: '1.1rem', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}
          >
            {temp !== null ? temp.toFixed(1) : '---'}
          </span>
          <span
            className="font-mono mb-px"
            style={{ color: '#5a7a9e', fontSize: '0.6rem' }}
          >
            °C
          </span>
        </div>
      </div>
    </div>
  )
}
