import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useAegisStore } from '../store/aegisStore'
import { getBandZone, BAND_ZONE_META } from '../lib/systemStates'

// ─── SVG icons ────────────────────────────────────────────────────────────────

function MindIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" style={{ color: '#4d9fff' }}>
      <path
        d="M4 14C4 8.477 8.477 4 14 4s10 4.477 10 10"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
      />
      <path
        d="M8 17c0 3.314 2.686 6 6 6s6-2.686 6-6"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
      />
      <path
        d="M2 13h3M14 2v3M23 13h3"
        stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"
      />
      <path
        d="M7 10q2-1 4 0t4 0t4 0"
        stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" fill="none"
      />
    </svg>
  )
}

function BodyIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" style={{ color: '#4d9fff' }}>
      <path
        d="M2 14h4l2-5 3 10 3-14 3 9 2-4 3 4h4"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  )
}

function EnvironmentIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" style={{ color: '#4d9fff' }}>
      <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M14 14L20 8"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
      />
      <path
        d="M14 14L10 20"
        stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.5"
      />
      <circle cx="14" cy="14" r="1.5" fill="currentColor" />
      <path
        d="M14 4v2M14 22v2M4 14h2M22 14h2"
        stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.5"
      />
    </svg>
  )
}

// ─── Accel strip canvas (Environment card only) ───────────────────────────────

interface AccelPoint { x: number; y: number; z: number }

function AccelStrip({ data }: { data: AccelPoint | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const historyRef = useRef<AccelPoint[]>([])
  const MAX_POINTS = 80

  useEffect(() => {
    if (!data) return
    historyRef.current = [...historyRef.current, data].slice(-MAX_POINTS)

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width
    const H = canvas.height
    const pts = historyRef.current
    if (pts.length < 2) return

    ctx.clearRect(0, 0, W, H)

    const channels: { key: keyof AccelPoint; color: string }[] = [
      { key: 'x', color: '#f87171' },
      { key: 'y', color: '#4ade80' },
      { key: 'z', color: '#60a5fa' },
    ]

    channels.forEach(({ key, color }) => {
      ctx.beginPath()
      ctx.strokeStyle = color
      ctx.globalAlpha = 0.7
      ctx.lineWidth = 1

      pts.forEach((pt, i) => {
        const xPos = (i / (MAX_POINTS - 1)) * W
        const norm = (pt[key] + 2) / 4        // map -2g..+2g → 0..1
        const yPos = H - norm * H * 0.85 - H * 0.075
        if (i === 0) ctx.moveTo(xPos, yPos)
        else ctx.lineTo(xPos, yPos)
      })

      ctx.stroke()
    })

    ctx.globalAlpha = 1
  }, [data])

  return (
    <div className="mt-2 pt-2" style={{ borderTop: '1px solid #1a2540' }}>
      <div className="flex items-center gap-2 mb-1">
        {[['X', '#f87171'], ['Y', '#4ade80'], ['Z', '#60a5fa']].map(([label, color]) => (
          <span key={label} className="font-mono flex items-center gap-1" style={{ fontSize: '0.55rem', color: '#5a7a9e' }}>
            <span style={{ color, fontSize: '0.55rem' }}>■</span>{label}
          </span>
        ))}
        <span className="font-mono ml-auto" style={{ fontSize: '0.55rem', color: '#2a3f5a' }}>ACCEL</span>
      </div>
      <canvas
        ref={canvasRef}
        width={220}
        height={32}
        style={{ width: '100%', height: 32, display: 'block' }}
      />
    </div>
  )
}

// ─── Single sensing card ──────────────────────────────────────────────────────

interface SensingCardProps {
  icon: React.ReactNode
  label: string
  labelJp: string
  value: number | null       // 0–100, or null = NO_SIGNAL
  accelData?: AccelPoint | null
}

function SensingCard({ icon, label, labelJp, value, accelData }: SensingCardProps) {
  const zone = getBandZone(value)
  const meta = BAND_ZONE_META[zone]
  const isNoSignal = zone === 'NO_SIGNAL'

  // GSAP animated display number
  const animObj = useRef({ val: 0 })
  const [displayVal, setDisplayVal] = useState(0)
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = value ?? 0
    gsap.to(animObj.current, {
      val: target,
      duration: 0.7,
      ease: 'power2.out',
      onUpdate: () => setDisplayVal(Math.round(animObj.current.val)),
    })
    if (barRef.current) {
      gsap.to(barRef.current, {
        width: `${target}%`,
        duration: 0.7,
        ease: 'power2.out',
      })
    }
  }, [value])

  return (
    <div
      className="flex-1 flex flex-col p-4 min-w-0 min-h-0 overflow-hidden"
      style={{
        backgroundColor: '#0d1320',
        border: '1px solid #1a2540',
        boxShadow: 'inset 0 1px 0 rgba(77,159,255,0.08)',
      }}
    >
      {/* Icon + labels */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <div
              className="font-mono tracking-widest"
              style={{ color: '#e2eaf5', fontSize: '0.7rem', letterSpacing: '0.2em' }}
            >
              {label}
            </div>
            <div className="font-mono" style={{ color: '#2a3f5a', fontSize: '0.6rem' }}>
              {labelJp}
            </div>
          </div>
        </div>
        {/* Zone tag */}
        {!isNoSignal && (
          <span
            className="font-mono"
            style={{ color: meta.hex, fontSize: '0.55rem', opacity: 0.8 }}
          >
            {zone}
          </span>
        )}
      </div>

      {/* Large value */}
      <div className="flex items-end gap-1 mb-3 flex-1">
        {isNoSignal ? (
          <span
            className="font-mono"
            style={{ color: '#2a3f5a', fontSize: '2rem', lineHeight: 1 }}
          >
            ---
          </span>
        ) : (
          <>
            <span
              className="font-mono"
              style={{ color: meta.hex, fontSize: '2.2rem', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}
            >
              {displayVal}
            </span>
            <span
              className="font-mono mb-1"
              style={{ color: meta.hex, fontSize: '0.9rem', opacity: 0.7 }}
            >
              %
            </span>
          </>
        )}
      </div>

      {/* Fill bar */}
      <div>
        <div
          className="relative w-full overflow-hidden"
          style={{
            height: 3,
            backgroundColor: '#0d1320',
            border: isNoSignal ? '1px dashed #2a3f5a' : '1px solid #1a2540',
          }}
        >
          {!isNoSignal && (
            <div
              ref={barRef}
              className="absolute left-0 top-0 bottom-0"
              style={{
                width: '0%',
                backgroundColor: meta.hex,
                boxShadow: meta.flickerBar ? `0 0 6px ${meta.hex}` : 'none',
              }}
            />
          )}
        </div>
      </div>

      {/* Accel strip (Environment card only) */}
      {accelData !== undefined && (
        <AccelStrip data={accelData} />
      )}
    </div>
  )
}

// ─── SensingTriad ─────────────────────────────────────────────────────────────

export function SensingTriad() {
  const bands = useAegisStore(s => s.bands)

  const mindVal  = bands?.mind.composite       ?? null
  const bodyVal  = bands?.body.composite       ?? null
  const envVal   = bands?.environment.composite ?? null

  const accelData = bands
    ? { x: bands.environment.accel_x, y: bands.environment.accel_y, z: bands.environment.accel_z }
    : null

  return (
    <div className="flex gap-px w-full h-full">
      <SensingCard
        icon={<MindIcon />}
        label="MIND"
        labelJp="精神"
        value={mindVal}
      />
      <SensingCard
        icon={<BodyIcon />}
        label="BODY"
        labelJp="身体"
        value={bodyVal}
      />
      <SensingCard
        icon={<EnvironmentIcon />}
        label="ENVIRONMENT"
        labelJp="環境"
        value={envVal}
        accelData={accelData}
      />
    </div>
  )
}
