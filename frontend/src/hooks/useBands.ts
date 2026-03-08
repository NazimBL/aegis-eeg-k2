import { useEffect } from 'react'
import { useAegisStore } from '../store/aegisStore'
import { mockBands } from '../lib/mockData'
import { streamBands } from '../lib/influx'
import type { BandsResponse } from '../types/sensor'

// Streams live bands from InfluxDB every 1000ms.
// Falls back to mock data if InfluxDB returns empty or throws.

export function useBands() {
  const usingMockData     = useAegisStore(s => s.usingMockData)
  const connectionState   = useAegisStore(s => s.connectionState)
  const setBands          = useAegisStore(s => s.setBands)
  const setEndpointStatus = useAegisStore(s => s.setEndpointStatus)

  const isActive =
    connectionState === 'LIVE' ||
    connectionState === 'SIGNAL_LOST' ||
    (connectionState === 'CALIBRATING' && usingMockData)

  useEffect(() => {
    if (!isActive) return

    if (usingMockData) {
      const id = setInterval(() => {
        setBands(mockBands())
        setEndpointStatus('bands', 'ok')
      }, 1000)
      setBands(mockBands())
      setEndpointStatus('bands', 'ok')
      return () => clearInterval(id)
    }

    let liveDataReceived = false

    const stopStream = streamBands('AF7', (influxBands) => {
      const values = Object.values(influxBands)
      const hasData = values.length > 0 && values.every(v => typeof v === 'number' && !isNaN(v))
      if (hasData) {
        liveDataReceived = true
        setBands(influxBands as unknown as BandsResponse)
        setEndpointStatus('bands', 'ok')
      }
    }, 1000)

    // Fall back to mock after 3s if InfluxDB returns nothing
    const fallback = setTimeout(() => {
      if (!liveDataReceived) {
        const id = setInterval(() => {
          setBands(mockBands())
          setEndpointStatus('bands', 'error')
        }, 1000)
        setBands(mockBands())
        setEndpointStatus('bands', 'error')
        ;(fallbackInterval as { current: ReturnType<typeof setInterval> | null }).current = id
      }
    }, 3000)

    const fallbackInterval: { current: ReturnType<typeof setInterval> | null } = { current: null }

    return () => {
      stopStream()
      clearTimeout(fallback)
      if (fallbackInterval.current) clearInterval(fallbackInterval.current)
    }
  }, [isActive, usingMockData, setBands, setEndpointStatus])
}
