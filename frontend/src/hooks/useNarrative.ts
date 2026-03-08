import { useEffect, useRef } from 'react'
import { API_BASE, POLL_NARRATIVE_MS, NARRATIVE_STALE_MS } from '../config'
import { useAegisStore } from '../store/aegisStore'
import { mockNarrative } from '../lib/mockData'
import type { NarrativeResponse } from '../types/sensor'

// Polls /eeg/narrative every POLL_NARRATIVE_MS (15000ms).
// Manages all four narrative states: LOADING → ACTIVE → STALE / UNKNOWN.
// Stale check runs every 5s to update the display without waiting for the next poll.
// Falls back to mock data silently on error — card is never blank.

export function useNarrative() {
  const usingMockData      = useAegisStore(s => s.usingMockData)
  const connectionState    = useAegisStore(s => s.connectionState)
  const setNarrative       = useAegisStore(s => s.setNarrative)
  const setNarrativeState  = useAegisStore(s => s.setNarrativeState)
  const setEndpointStatus  = useAegisStore(s => s.setEndpointStatus)
  const narrativeReceivedAt = useAegisStore(s => s.narrativeReceivedAt)
  const narrativeState     = useAegisStore(s => s.narrativeState)

  const isActive =
    connectionState === 'LIVE' ||
    connectionState === 'SIGNAL_LOST' ||
    (connectionState === 'CALIBRATING' && usingMockData)
  const hasFirstResult = useRef(false)

  // ── Main poll ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isActive) return

    const poll = async () => {
      if (usingMockData) {
        const data = mockNarrative()
        setNarrative(data)
        hasFirstResult.current = true
        setEndpointStatus('narrative', 'ok')
        return
      }

      try {
        const res = await fetch(`${API_BASE}/eeg/narrative`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data: NarrativeResponse = await res.json()

        if (!data?.text) {
          // Endpoint responded but with empty/missing text
          if (!hasFirstResult.current) setNarrativeState('UNKNOWN')
          setEndpointStatus('narrative', 'ok')
          return
        }

        setNarrative(data)
        hasFirstResult.current = true
        setEndpointStatus('narrative', 'ok')
      } catch {
        if (!hasFirstResult.current) {
          // First poll failed — show UNKNOWN rather than LOADING indefinitely
          setNarrativeState('UNKNOWN')
        }
        // After first result, keep showing existing narrative (may go STALE via checker)
        setEndpointStatus('narrative', 'error')

        // Mock fallback so card always has content after first failure
        if (!hasFirstResult.current) {
          const data = mockNarrative()
          setNarrative(data)
          hasFirstResult.current = true
        }
      }
    }

    const id = setInterval(poll, POLL_NARRATIVE_MS)
    poll()

    return () => clearInterval(id)
  }, [isActive, usingMockData, setNarrative, setNarrativeState, setEndpointStatus])

  // ── Stale checker — runs every 5s ──────────────────────────────────────────
  // Independently checks whether the last reading is older than NARRATIVE_STALE_MS.
  // Does not interfere with the poll interval.
  useEffect(() => {
    const check = () => {
      if (narrativeState !== 'ACTIVE' && narrativeState !== 'STALE') return
      if (narrativeReceivedAt === null) return
      const age = Date.now() - narrativeReceivedAt
      if (age > NARRATIVE_STALE_MS && narrativeState === 'ACTIVE') {
        setNarrativeState('STALE')
      } else if (age <= NARRATIVE_STALE_MS && narrativeState === 'STALE') {
        setNarrativeState('ACTIVE')
      }
    }

    const id = setInterval(check, 5000)
    return () => clearInterval(id)
  }, [narrativeState, narrativeReceivedAt, setNarrativeState])
}
