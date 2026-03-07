import { InfluxDB } from '@influxdata/influxdb-client'

const INFLUX_URL = import.meta.env.VITE_INFLUX_URL
const INFLUX_TOKEN = import.meta.env.VITE_INFLUX_TOKEN
const INFLUX_ORG = import.meta.env.VITE_INFLUX_ORG
const INFLUX_BUCKET = import.meta.env.VITE_INFLUX_BUCKET

const client = new InfluxDB({ url: INFLUX_URL, token: INFLUX_TOKEN })
const queryApi = client.getQueryApi(INFLUX_ORG)

export async function getAlphaBands(): Promise<Record<string, number>> {
  const query = `from(bucket: "${INFLUX_BUCKET}")
    |> range(start: -10s)
    |> filter(fn: (r) => r._measurement == "eeg_bands")
    |> filter(fn: (r) => r._field == "alpha")
    |> last()
  `
  const result: Record<string, number> = {}
  for await (const { values, tableMeta } of queryApi.iterateRows(query)) {
    const row = tableMeta.toObject(values)
    result[row.channel] = row._value
  }
  return result
}

export async function getAllBands(channel = 'AF7'): Promise<Record<string, number>> {
  const query = `from(bucket: "${INFLUX_BUCKET}")
    |> range(start: -10s)
    |> filter(fn: (r) => r._measurement == "eeg_bands")
    |> filter(fn: (r) => r.channel == "${channel}")
    |> last()
    |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
  `
  let bands: Record<string, number> = {}
  for await (const { values, tableMeta } of queryApi.iterateRows(query)) {
    const row = tableMeta.toObject(values)
    bands = {
      delta: row.delta,
      theta: row.theta,
      alpha: row.alpha,
      beta: row.beta,
      gamma: row.gamma,
    }
  }
  return bands
}

export function streamBands(
  channel: string,
  onUpdate: (bands: Record<string, number>) => void,
  intervalMs = 1000
) {
  const timer = setInterval(async () => {
    const bands = await getAllBands(channel)
    onUpdate(bands)
  }, intervalMs)
  return () => clearInterval(timer)
}
