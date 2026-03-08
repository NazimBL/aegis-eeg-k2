# Aegis EEG — API Contract

Base URL: `http://localhost:8000`

> Use `mock_server.py` for frontend development (no hardware needed).  
> Use `api_server.py` for live data from the Muse 2 headset.

---

## Endpoints

### `GET /health`
Liveness check. Poll at any interval.

**Response**
```json
{
  "status": "ok",
  "time": 1741369724.381
}
```

---

### `GET /eeg/raw`
Latest raw EEG sample — one µV value per electrode.  
**Recommended poll interval: 50 ms**

**Response**
```json
{
  "timestamp": 1741369724.381,
  "channels": {
    "TP9":  -12.4,
    "AF7":    8.1,
    "AF8":    9.3,
    "TP10": -11.2
  }
}
```

| Field | Type | Notes |
|---|---|---|
| `timestamp` | `float` | Unix seconds (UTC). `0.0` if no data yet. |
| `channels` | `object` | Empty `{}` if InfluxDB has no data in last 30 s |

**Channel locations on the head**
```
        AF7 ──── AF8
       /              \
    TP9                TP10
```

---

### `GET /eeg/bands`
Brainwave band power via Welch PSD — updated every ~1 second.  
**Recommended poll interval: 500 ms**

**Response**
```json
{
  "timestamp": 1741369724.381,
  "bands": {
    "TP9":  { "delta": 4.21, "theta": 1.83, "alpha": 2.87, "beta": 0.54, "gamma": 0.12 },
    "AF7":  { "delta": 3.94, "theta": 2.10, "alpha": 3.42, "beta": 0.61, "gamma": 0.09 },
    "AF8":  { "delta": 4.07, "theta": 1.97, "alpha": 3.15, "beta": 0.58, "gamma": 0.11 },
    "TP10": { "delta": 3.88, "theta": 1.74, "alpha": 2.63, "beta": 0.49, "gamma": 0.10 }
  }
}
```

| Field | Type | Notes |
|---|---|---|
| `timestamp` | `float` | Unix seconds of the latest sample |
| `bands` | `object` | Empty `{}` if no data in last 30 s |

**Band definitions**

| Band | Frequency | Associated state |
|---|---|---|
| `delta` | 0.5 – 4 Hz | Deep sleep |
| `theta` | 4 – 8 Hz | Drowsy / meditative |
| `alpha` | 8 – 13 Hz | Relaxed, eyes closed ↑ |
| `beta`  | 13 – 30 Hz | Active thinking / focus |
| `gamma` | 30 – 45 Hz | High cognitive load |

---

## Quick start (frontend)

```bash
# Install mock server deps
pip install fastapi uvicorn

# Start mock (no hardware needed)
uvicorn mock_server:app --host 0.0.0.0 --port 8000 --reload

# Start real server (requires .env + muse_stream.py running)
uvicorn api_server:app --host 0.0.0.0 --port 8000 --reload
```

## curl examples

```bash
# Health
curl http://localhost:8000/health

# Raw EEG
curl http://localhost:8000/eeg/raw

# Band powers
curl http://localhost:8000/eeg/bands
```

## TypeScript fetch example

```typescript
// Poll band powers every 500ms
const BASE = 'http://localhost:8000'

async function getBands() {
  const res  = await fetch(`${BASE}/eeg/bands`)
  const data = await res.json()
  // data.bands.AF7.alpha → frontal alpha power (float)
  return data
}
```
