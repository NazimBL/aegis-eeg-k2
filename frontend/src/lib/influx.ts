/**
 * lib/influx.ts — rewired to use FastAPI backend
 *
 * Previously queried InfluxDB Cloud directly from the browser using
 * @influxdata/influxdb-client. That approach fails because:
 *   1. InfluxDB Cloud blocks CORS from browser origins
 *   2. The InfluxDB token would be exposed in the JS bundle
 *
 * Now all data flows through our FastAPI server:
 *   GET /eeg/bands  →  { timestamp, bands: { TP9: { delta, ...}, AF7: ... } }
 *   GET /eeg/raw    →  { timestamp, channels: { TP9, AF7, AF8, TP10 } }
 *
 * The exported function signatures are IDENTICAL to before — no changes
 * needed in useBands.ts, bandsStore.ts, or any consumer.
 */

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

type BandMap = Record<string, number>

// ── Fetch helpers ─────────────────────────────────────────────────────────────
async function fetchBands(): Promise<{ timestamp: number; bands: Record<string, BandMap> }> {
  const res = await fetch(`${BASE_URL}/eeg/bands`)
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

// ── Public API (same signatures as before) ────────────────────────────────────

/**
 * Get the latest alpha power for every channel.
 * Returns { TP9: 1.24, AF7: 2.87, AF8: 2.10, TP10: 0.94 }
 */
export async function getAlphaBands(): Promise<BandMap> {
  try {
    const data   = await fetchBands()
    const result: BandMap = {}
    for (const [ch, bands] of Object.entries(data.bands ?? {})) {
      result[ch] = bands.alpha ?? 0
    }
    return result
  } catch {
    return {}
  }
}

/**
 * Get all 5 bands for a single channel.
 * Returns { delta: 4.2, theta: 1.8, alpha: 2.9, beta: 0.5, gamma: 0.1 }
 */
export async function getAllBands(channel = 'AF7'): Promise<BandMap> {
  try {
    const data = await fetchBands()
    return data.bands?.[channel] ?? {}
  } catch {
    return {}
  }
}

/**
 * Poll band powers for a channel at intervalMs and call onUpdate each time.
 * Returns a cleanup function (pass to useEffect return).
 */
export function streamBands(
  channel: string,
  onUpdate: (bands: BandMap) => void,
  intervalMs = 1000
): () => void {
  const timer = setInterval(async () => {
    const bands = await getAllBands(channel)
    onUpdate(bands)
  }, intervalMs)
  return () => clearInterval(timer)
}
