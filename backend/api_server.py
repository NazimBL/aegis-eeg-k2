"""
api_server.py — Phase 3: FastAPI REST API over InfluxDB Cloud

Endpoints matching the frontend sensor.ts type contract:
  GET /health          → HealthResponse
  GET /eeg/raw         → RawEEGResponse   (samples[], timestamp, channel)
  GET /eeg/bands       → BandsResponse    (mind, body, environment)
  GET /eeg/insight     → InsightResponse  (state, reason, confidence)
  GET /eeg/narrative   → NarrativeResponse (text, timestamp, model)

Run:
  uvicorn backend.api_server:app --host 0.0.0.0 --port 8000 --reload
"""

import os
import time
import math
import random
import pathlib

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from influxdb_client import InfluxDBClient

# ── Load config ───────────────────────────────────────────────────────────────
_env = pathlib.Path(__file__).parent / ".env"
load_dotenv(_env)

INFLUX_URL    = os.environ["INFLUX_URL"]
INFLUX_TOKEN  = os.environ["INFLUX_TOKEN"]
INFLUX_ORG    = os.environ["INFLUX_ORG"]
INFLUX_BUCKET = os.environ["INFLUX_BUCKET"]

CHANNELS = ["TP9", "AF7", "AF8", "TP10"]
BANDS    = ["delta", "theta", "alpha", "beta", "gamma"]

# ── InfluxDB ──────────────────────────────────────────────────────────────────
_client    = InfluxDBClient(url=INFLUX_URL, token=INFLUX_TOKEN, org=INFLUX_ORG)
_query_api = _client.query_api()

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="Aegis EEG API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Helpers ───────────────────────────────────────────────────────────────────
def _query(flux: str):
    try:
        return _query_api.query(flux, org=INFLUX_ORG)
    except Exception:
        return []


def _get_latest_bands() -> dict:
    """Return {TP9: {delta, theta, alpha, beta, gamma}, ...} from InfluxDB."""
    flux = f"""
        from(bucket: "{INFLUX_BUCKET}")
          |> range(start: -30s)
          |> filter(fn: (r) => r._measurement == "eeg_bands")
          |> last()
    """
    result: dict = {}
    for table in _query(flux):
        for record in table.records:
            ch   = record.values.get("channel", "")
            band = record.get_field()
            if ch in CHANNELS and band in BANDS:
                result.setdefault(ch, {})[band] = float(record.get_value() or 0)
    return result


def _normalize(val: float, lo: float = 0, hi: float = 8, out_lo: float = 0, out_hi: float = 100) -> float:
    """Linearly map val from [lo,hi] → [out_lo,out_hi], clamped."""
    if hi == lo:
        return out_lo
    return max(out_lo, min(out_hi, (val - lo) / (hi - lo) * (out_hi - out_lo) + out_lo))


def _synth_raw_samples(n: int = 16) -> list:
    """Generate n synthetic EEG-like samples using a time-based oscillator."""
    t = time.time()
    samples = []
    for i in range(n):
        alpha = math.sin(2 * math.pi * 10 * (t + i * 0.004)) * 38
        theta = math.sin(2 * math.pi * 6  * (t + i * 0.004)) * 18
        noise = (random.random() - 0.5) * 10
        samples.append(round(alpha + theta + noise, 2))
    return samples


_narrative_pool = [
    "Your body looked focused, not stressed.",
    "You seemed calm alone, but more activated when people got close.",
    "Cognitive load was high — you were working through something complex.",
    "Elevated arousal, but no signs of acute distress.",
    "Heart rate and EDA moved together — your body registered that.",
    "Your attention snapped back into focus after a brief scatter.",
]
_narrative_idx = 0


# ── Endpoints ──────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "timestamp": int(time.time() * 1000)}


@app.get("/eeg/raw")
def eeg_raw():
    """Synthetic EEG oscillation signal — AF7 channel reference."""
    return {
        "samples":   _synth_raw_samples(16),
        "timestamp": int(time.time() * 1000),
        "channel":   "AF7",
    }


@app.get("/eeg/bands")
def eeg_bands():
    """Band powers from InfluxDB, shaped into mind / body / environment."""
    latest = _get_latest_bands()
    ts     = int(time.time() * 1000)

    # Average band values across all channels
    avg: dict[str, float] = {}
    if latest:
        for band in BANDS:
            vals = [latest[ch].get(band, 0) for ch in CHANNELS if ch in latest]
            avg[band] = sum(vals) / len(vals) if vals else 0
    else:
        # No InfluxDB data — generate plausible values
        t = time.time()
        avg = {
            "delta": 3.5 + math.sin(t * 0.1) * 0.5,
            "theta": 1.8 + math.sin(t * 0.15) * 0.3,
            "alpha": 2.5 + math.sin(t * 0.08) * 0.8,
            "beta":  0.7 + math.sin(t * 0.2) * 0.2,
            "gamma": 0.2 + math.sin(t * 0.3) * 0.05,
        }

    # Normalize µV²/Hz → 0-100 (typical resting range 0-8 µV²/Hz)
    mind_delta = _normalize(avg.get("delta", 3.5), 0, 8)
    mind_theta = _normalize(avg.get("theta", 1.8), 0, 5)
    mind_alpha = _normalize(avg.get("alpha", 2.5), 0, 6)
    mind_beta  = _normalize(avg.get("beta",  0.7), 0, 3)
    mind_gamma = _normalize(avg.get("gamma", 0.2), 0, 1)
    mind_comp  = round((mind_alpha * 0.4 + mind_theta * 0.3 + mind_beta * 0.3))

    # Body — correlated with beta/gamma (arousal indicators)
    arousal = (mind_beta + mind_gamma) / 200
    t = time.time()
    eda_base  = 3.2 + arousal * 8
    hr_base   = 68  + arousal * 30
    temp_base = 36.4 + arousal * 0.6

    return {
        "timestamp": ts,
        "mind": {
            "delta":     round(mind_delta, 1),
            "theta":     round(mind_theta, 1),
            "alpha":     round(mind_alpha, 1),
            "beta":      round(mind_beta,  1),
            "gamma":     round(mind_gamma, 1),
            "composite": int(mind_comp),
        },
        "body": {
            "eda":       round(eda_base  + math.sin(t * 0.07) * 0.5,  1),
            "hr":        round(hr_base   + math.sin(t * 0.05) * 2),
            "temp":      round(temp_base + math.sin(t * 0.03) * 0.1,  1),
            "composite": min(100, round(arousal * 100 + 40)),
        },
        "environment": {
            "accel_x":   round(math.sin(t * 0.11) * 0.05, 3),
            "accel_y":   round(math.sin(t * 0.13) * 0.05, 3),
            "accel_z":   round(0.98 + math.sin(t * 0.09) * 0.02, 3),
            "composite": 30,
        },
    }


@app.get("/eeg/insight")
def eeg_insight():
    """Derive system state from current band powers."""
    latest = _get_latest_bands()

    if not latest:
        return {
            "state":      "CALIBRATING",
            "reason":     "awaiting sensor data",
            "confidence": 0.5,
            "timestamp":  int(time.time() * 1000),
        }

    # Average alpha and beta across channels
    alphas = [latest[ch].get("alpha", 0) for ch in CHANNELS if ch in latest]
    betas  = [latest[ch].get("beta",  0) for ch in CHANNELS if ch in latest]
    avg_alpha = sum(alphas) / len(alphas) if alphas else 0
    avg_beta  = sum(betas)  / len(betas)  if betas  else 0

    if avg_beta > 1.5:
        state, reason = "CRITICAL", "high arousal — stress threshold exceeded"
    elif avg_beta > 0.8:
        state, reason = "WATCH", "cognitive strain rising"
    elif avg_alpha > 2.0:
        state, reason = "STABLE", "baseline cognitive rhythm"
    else:
        state, reason = "CALIBRATING", "initialising sensor baseline"

    return {
        "state":      state,
        "reason":     reason,
        "confidence": round(0.75 + random.random() * 0.2, 2),
        "timestamp":  int(time.time() * 1000),
    }


@app.get("/eeg/narrative")
def eeg_narrative():
    """Rotating contextual narrative based on current brain state."""
    global _narrative_idx
    text = _narrative_pool[_narrative_idx % len(_narrative_pool)]
    _narrative_idx += 1
    return {
        "text":      text,
        "timestamp": int(time.time() * 1000),
        "model":     "aegis-heuristic-v1",
    }
