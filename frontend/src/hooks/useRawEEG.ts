import { useEffect, useRef } from 'react'
import { API_BASE, POLL_RAW_MS } from '../config'
import { useAegisStore } from '../store/aegisStore'
import { mockRawEEG } from '../lib/mockData'
import type { RawEEGResponse } from '../types/sensor'

// Polls /eeg/raw every POLL_RAW_MS (50ms).
// Uses AbortController to cancel the previous in-flight request before
// issuing the next — prevents request flooding at high poll rates.
// Falls back to mock data silently when usingMockData is true.

export function useRawEEG() {
  const usingMockData    = useAegisStore(s => s.usingMockData)
  const connectionState  = useAegisStore(s => s.connectionState)
  const appendEEGSamples = useAegisStore(s => s.appendEEGSamples)
  const setEndpointStatus = useAegisStore(s => s.setEndpointStatus)

  const controllerRef = useRef<AbortController | null>(null)

  // Also active during CALIBRATING when in mock mode so data is ready immediately on LIVE
  const isActive =
    connectionState === 'LIVE' ||
    connectionState === 'SIGNAL_LOST' ||
    (connectionState === 'CALIBRATING' && usingMockData)

  useEffect(() => {
    if (!isActive) return

    const poll = async () => {
      // Cancel any previous in-flight request
      if (controllerRef.current) {
        controllerRef.current.abort()
      }

      if (usingMockData) {
        const data = mockRawEEG()
        appendEEGSamples(data.samples)
        setEndpointStatus('raw', 'ok')
        return
      }

      const controller = new AbortController()
      controllerRef.current = controller

      try {
        const res = await fetch(`${API_BASE}/eeg/raw`, { signal: controller.signal })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data: RawEEGResponse = await res.json()
        appendEEGSamples(data.samples)
        setEndpointStatus('raw', 'ok')
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
        // On error fall back to mock for this tick
        const data = mockRawEEG()
        appendEEGSamples(data.samples)
        setEndpointStatus('raw', 'error')
      }
    }

    const id = setInterval(poll, POLL_RAW_MS)
    poll() // fire immediately on mount

    return () => {
      clearInterval(id)
      controllerRef.current?.abort()
      controllerRef.current = null
    }
  }, [isActive, usingMockData, appendEEGSamples, setEndpointStatus])
}
