import { useEffect, useRef } from 'react'
import gsap from 'gsap'

import { Header }          from './components/Header'
import { ConnectionScreen } from './components/ConnectionScreen'
import { SensingTriad }    from './components/SensingTriad'
import { SystemStateCard } from './components/SystemStateCard'
import { StressTestCard }  from './components/StressTestCard'
import { WaveformCanvas }  from './components/WaveformCanvas'
import { BiometricStrip }  from './components/BiometricStrip'
import { EventLog }        from './components/EventLog'

import { useHealth }    from './hooks/useHealth'
import { useRawEEG }    from './hooks/useRawEEG'
import { useBands }     from './hooks/useBands'
import { useInsight }   from './hooks/useInsight'
import { useNarrative } from './hooks/useNarrative'

function App() {
  // ── Data hooks ─────────────────────────────────────────────────────────────
  // All hooks are self-contained and write directly to the Zustand store.
  // Order matters: useHealth must fire first to set connection state.
  useHealth()
  useRawEEG()
  useBands()
  useInsight()
  useNarrative()

  // ── CRT boot animation ─────────────────────────────────────────────────────
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return

    // 1. Set explicit initial states — fromTo() guarantees both ends
    //    regardless of whatever GSAP may have set on a previous run
    gsap.set(el, { scaleY: 0.005, transformOrigin: 'center center' })
    gsap.set('.aegis-content', { opacity: 0, filter: 'blur(5px)' })
    gsap.set('.aegis-card', { opacity: 0 })

    const tl = gsap.timeline({ delay: 0.1 })

    // 1. Screen snaps open from a thin horizontal line
    tl.to(el, {
      scaleY: 1,
      duration: 0.35,
      ease: 'power3.out',
    })

    // 2. Content resolves out of blur — feels like phosphors settling
    tl.to('.aegis-content', {
      opacity: 1,
      filter: 'blur(0px)',
      duration: 0.55,
      ease: 'power2.out',
    }, '-=0.1')

    // 3. AEGIS title flickers once with neon glow
    tl.to('.aegis-title', {
      opacity: 0.15,
      duration: 0.04,
      yoyo: true,
      repeat: 5,
      ease: 'none',
    }, '-=0.35')

    // 4. Bento cards stagger in — explicit fromTo so destination is always 1
    tl.fromTo('.aegis-card',
      { opacity: 0 },
      { opacity: 1, duration: 0.22, stagger: { amount: 0.4, from: 'start' }, ease: 'power2.out' },
      '-=0.25'
    )

    // No cleanup — this is a one-shot boot animation
  }, [])

  return (
    /*
     * h-screen + overflow-hidden locks the entire layout to the viewport.
     * This prevents canvas redraws and flex/grid height recalculations
     * from ever pushing content outside the screen boundary.
     */
    <div
      ref={rootRef}
      className="aegis-dashboard h-screen overflow-hidden flex flex-col"
      style={{ backgroundColor: '#080c14' }}
    >
      <ConnectionScreen />

      {/* ── Header ── */}
      <div className="aegis-content flex-shrink-0">
        <Header />
      </div>

      {/*
       * ── Bento grid ──
       *
       * flex-1 min-h-0: fills remaining viewport height without overflowing.
       * min-h-0 is critical — without it a flex child ignores overflow:hidden
       * and can grow past the parent's boundary.
       *
       * Desktop (lg+) explicit row heights via grid-template-rows:
       *   Row 2 (Sensing Triad): 170px fixed
       *   Row 3 (System + Stress): 230px fixed
       *   Row 4 (Biometrics / Waveform / Log): 1fr — takes all remaining space
       *
       * Mobile: single column, auto rows, natural scroll.
       */}
      <main
        className="aegis-content flex-1 min-h-0 grid gap-px p-px
                   grid-cols-1
                   lg:grid-cols-6 lg:grid-rows-[170px_230px_1fr]"
        style={{ backgroundColor: '#080c14' }}
      >
        {/* ROW 2 */}
        <div className="col-span-1 lg:col-span-6 min-h-0 aegis-card">
          <SensingTriad />
        </div>

        {/* ROW 3 LEFT */}
        <div className="col-span-1 lg:col-span-4 min-h-0 aegis-card">
          <SystemStateCard />
        </div>

        {/* ROW 3 RIGHT */}
        <div className="col-span-1 lg:col-span-2 min-h-0 aegis-card">
          <StressTestCard />
        </div>

        {/* ROW 4A */}
        <div className="col-span-1 lg:col-span-1 min-h-0 aegis-card">
          <BiometricStrip />
        </div>

        {/* ROW 4B */}
        <div className="col-span-1 lg:col-span-3 min-h-0 aegis-card">
          <WaveformCanvas />
        </div>

        {/* ROW 4C */}
        <div className="col-span-1 lg:col-span-2 min-h-0 aegis-card">
          <EventLog />
        </div>
      </main>
    </div>
  )
}

export default App
