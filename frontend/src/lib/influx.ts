/**
 * lib/influx.ts — rewired to use FastAPI backend instead of InfluxDB browser SDK.
 *
 * Previously used @influxdata/influxdb-client which:
 *   1. Cannot query InfluxDB Cloud from a browser (CORS blocked)
 *   2. Exposes the token in the JS bundle
 *
 * Now all data flows through our FastAPI server at API_BASE (config.ts).
 * The exported signatures are kept compatible with how the hooks call them.
 */

import type { BandsResponse } from '../types/sensor'
import { API_BASE } from '../config'

/**
 * Fetch the full BandsResponse from GET /eeg/bands.
 * Returns null on any network or parse error — callers fall back to mock.
 */
export async function getAllBands(_channel = 'AF7'): Promise<BandsResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/eeg/bands`)
    if (!res.ok) return null
    return res.json() as Promise<BandsResponse>
  } catch {
    return null
  }
}

/**
 * Convenience: alpha value from the mind object.
 * Not used by the current hooks but kept for compatibility.
 */
export async function getAlphaBands(): Promise<Record<string, number>> {
  const data = await getAllBands()
  if (!data) return {}
  return { AF7: data.mind.alpha }
}

/**
 * Poll /eeg/bands every intervalMs and call onUpdate with the full BandsResponse.
 * Returns a cleanup function (pass to useEffect return).
 * Only fires onUpdate when data is non-null — callers' mock fallbacks handle null.
 */
export function streamBands(
  channel: string,
  onUpdate: (bands: BandsResponse) => void,
  intervalMs = 1000
): () => void {
  const timer = setInterval(async () => {
    const bands = await getAllBands(channel)
    if (bands) onUpdate(bands)
  }, intervalMs)
  return () => clearInterval(timer)
}
