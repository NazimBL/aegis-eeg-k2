import { useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { streamBands } from '../lib/influx'
import { getMockBands } from '../lib/mockData'
import { useBandsStore } from '../store/bandsStore'

export function useBands(channel = 'AF7') {
  const { setBands, setIsLive } = useBandsStore()

  useEffect(() => {
    let stopped = false
    let stopStream: (() => void) | null = null

    function startMockFallback() {
      setIsLive(false)
      const timer = setInterval(() => {
        if (!stopped) setBands(getMockBands())
      }, 1000)
      return () => clearInterval(timer)
    }

    function onUpdate(bands: Record<string, number>) {
      if (stopped) return
      const hasValues = Object.values(bands).some((v) => typeof v === 'number' && !isNaN(v))
      if (hasValues) {
        setIsLive(true)
        setBands(bands)
      }
    }

    try {
      stopStream = streamBands(channel, onUpdate, 1000)

      // Give InfluxDB 3 seconds to return data before falling back to mock
      const fallbackTimer = setTimeout(() => {
        if (stopped) return
        useBandsStore.getState().isLive === false && startMockFallback()
      }, 3000)

      return () => {
        stopped = true
        clearTimeout(fallbackTimer)
        stopStream?.()
      }
    } catch {
      const stopMock = startMockFallback()
      return () => {
        stopped = true
        stopMock()
      }
    }
  }, [channel, setBands, setIsLive])

  return useBandsStore(useShallow((s) => ({ bands: s.bands, isLive: s.isLive })))
}
