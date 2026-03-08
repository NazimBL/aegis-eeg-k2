import { useEffect } from 'react'
import { API_BASE, POLL_INSIGHT_MS } from '../config'
import { useAegisStore } from '../store/aegisStore'
import { mockInsight } from '../lib/mockData'
import type { InsightResponse } from '../types/sensor'

// Polls /eeg/insight every POLL_INSIGHT_MS (5000ms).
// Drives: system state label in hero card, system state reason, endpoint dot.
// setInsight() in the store also calls setSystemState() automatically.
// Falls back to mock data silently on error.

export function useInsight() {
  const usingMockData     = useAegisStore(s => s.usingMockData)
  const connectionState   = useAegisStore(s => s.connectionState)
  const setInsight        = useAegisStore(s => s.setInsight)
  const appendEvent       = useAegisStore(s => s.appendEvent)
  const setEndpointStatus = useAegisStore(s => s.setEndpointStatus)
  const systemState       = useAegisStore(s => s.systemState)

  const isActive =
    connectionState === 'LIVE' ||
    connectionState === 'SIGNAL_LOST' ||
    (connectionState === 'CALIBRATING' && usingMockData)

  useEffect(() => {
    if (!isActive) return

    const poll = async () => {
      if (usingMockData) {
        const data = mockInsight()
        const prevState = systemState
        setInsight(data)
        // Append an event only when state actually changes
        if (data.state !== prevState) {
          const severity = data.state === 'CRITICAL' ? 'CRITICAL'
            : data.state === 'WATCH' ? 'ATTENTION'
            : data.state === 'STABLE' ? 'RESOLVED'
            : 'ROUTINE'
          appendEvent(severity, `STATE TRANSITION → ${data.state}: ${data.reason}`)
        }
        setEndpointStatus('insight', 'ok')
        return
      }

      try {
        const res = await fetch(`${API_BASE}/eeg/insight`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data: InsightResponse = await res.json()
        const prevState = systemState
        setInsight(data)
        if (data.state !== prevState) {
          const severity = data.state === 'CRITICAL' ? 'CRITICAL'
            : data.state === 'WATCH' ? 'ATTENTION'
            : data.state === 'STABLE' ? 'RESOLVED'
            : 'ROUTINE'
          appendEvent(severity, `STATE TRANSITION → ${data.state}: ${data.reason}`)
        }
        setEndpointStatus('insight', 'ok')
      } catch {
        const data = mockInsight()
        setInsight(data)
        setEndpointStatus('insight', 'error')
      }
    }

    const id = setInterval(poll, POLL_INSIGHT_MS)
    poll()

    return () => clearInterval(id)
  }, [isActive, usingMockData, setInsight, appendEvent, setEndpointStatus, systemState])
}
