import { useEffect, useRef } from 'react'
import { API_BASE } from '../config'
import { useAegisStore } from '../store/aegisStore'
import { mockHealth } from '../lib/mockData'

// Fires once on mount. Determines whether the backend is reachable.
// On success  → connectionState = CALIBRATING (spinner phase begins)
// On failure  → connectionState = SIGNAL_LOST, usingMockData = true, event appended
// Either way, polling hooks proceed — they check usingMockData themselves.

export function useHealth() {
  const checked = useRef(false)
  const setConnectionState = useAegisStore(s => s.setConnectionState)
  const switchToMock        = useAegisStore(s => s.switchToMock)
  const appendEvent         = useAegisStore(s => s.appendEvent)

  useEffect(() => {
    if (checked.current) return
    checked.current = true

    setConnectionState('CONNECTING')

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 4000)

    fetch(`${API_BASE}/health`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data) => {
        // Validate shape — just needs status: 'ok'
        if (data?.status === 'ok') {
          setConnectionState('CALIBRATING')
          appendEvent('RESOLVED', 'SENSOR LINK ESTABLISHED')
        } else {
          throw new Error('unexpected health response')
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError') {
          appendEvent('ATTENTION', 'HEALTH CHECK TIMED OUT — SWITCHING TO SIMULATED DATA')
        } else {
          appendEvent('ATTENTION', 'SENSOR LINK: DISCONNECTED — SWITCHING TO SIMULATED DATA')
        }
        // Fall back: use mock, mark mock mode, set connection state
        mockHealth() // validate mock is callable
        switchToMock()
        setConnectionState('SIGNAL_LOST')
        // Dashboard still loads — polling hooks will use mock data
      })
      .finally(() => {
        clearTimeout(timeout)
      })

    return () => {
      controller.abort()
      clearTimeout(timeout)
    }
  }, [setConnectionState, switchToMock, appendEvent])
}
