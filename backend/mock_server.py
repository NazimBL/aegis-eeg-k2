"""
mock_server.py — Mock EEG API matching the full frontend type contract.

Identical endpoints to api_server.py but uses time-based simulation.
Run:
  uvicorn backend.mock_server:app --host 0.0.0.0 --port 8000 --reload
"""

import time
import math
import random

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Aegis EEG API — MOCK", version="2.0.0-mock")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Internal state (mirrors mockData.ts) ──────────────────────────────────────
_mind_base = 42.0
_body_base = 55.0
_env_base  = 30.0
_eda_base  = 3.2
_hr_base   = 68.0
_temp_base = 36.4
_accel_x   = 0.0
_accel_y   = 0.0
_accel_z   = 0.98

_insight_states = ["CALIBRATING", "STABLE", "STABLE", "WATCH", "STABLE", "CRITICAL", "WATCH", "STABLE"]
_insight_idx    = 0
_insight_reasons = {
    "STABLE":      "baseline cognitive rhythm",
    "WATCH":       "cognitive strain rising",
    "CRITICAL":    "high arousal — stress threshold exceeded",
    "CALIBRATING": "initialising sensor baseline",
    "OFFLINE":     "no signal received",
}

_narratives = [
    "Your body looked focused, not stressed.",
    "You seemed calm alone, but more activated when people got close.",
    "This moment felt socially charged, but not negative.",
    "Cognitive load was high — you were working through something complex.",
    "Elevated arousal, but no signs of acute distress.",
    "Your attention was scattered briefly, then snapped back into focus.",
    "Heart rate and EDA moved together — your body registered that.",
]
_narrative_idx = 0


def _noise(scale: float = 1.0) -> float:
    return (random.random() - 0.5) * 2 * scale


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _drift():
    global _mind_base, _body_base, _env_base
    global _eda_base, _hr_base, _temp_base
    global _accel_x, _accel_y, _accel_z
    _mind_base = _clamp(_mind_base + _noise(1.5), 35, 85)
    _body_base = _clamp(_body_base + _noise(1.2), 30, 90)
    _env_base  = _clamp(_env_base  + _noise(1.0), 15, 75)
    _eda_base  = _clamp(_eda_base  + _noise(0.2), 0.5, 18)
    _hr_base   = _clamp(_hr_base   + _noise(1.0), 52, 110)
    _temp_base = _clamp(_temp_base + _noise(0.05), 35.5, 37.8)
    _accel_x   = _clamp(_accel_x   + _noise(0.04), -1.2, 1.2)
    _accel_y   = _clamp(_accel_y   + _noise(0.04), -1.2, 1.2)
    _accel_z   = _clamp(_accel_z   + _noise(0.02), 0.7, 1.3)


# ── Endpoints ──────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "timestamp": int(time.time() * 1000)}


@app.get("/eeg/raw")
def eeg_raw():
    t = time.time()
    samples = []
    for i in range(16):
        alpha    = math.sin(2 * math.pi * 10 * (t + i * 0.004)) * 40
        theta    = math.sin(2 * math.pi * 6  * (t + i * 0.004)) * 20
        artifact = _noise(5)
        samples.append(round(alpha + theta + artifact, 2))
    return {
        "samples":   samples,
        "timestamp": int(time.time() * 1000),
        "channel":   "AF7",
    }


@app.get("/eeg/bands")
def eeg_bands():
    _drift()
    return {
        "timestamp": int(time.time() * 1000),
        "mind": {
            "delta":     round(_clamp(20 + _noise(5), 0, 100), 1),
            "theta":     round(_clamp(25 + _noise(6), 0, 100), 1),
            "alpha":     round(_clamp(_mind_base * 0.6 + _noise(4), 0, 100), 1),
            "beta":      round(_clamp(_mind_base * 0.4 + _noise(5), 0, 100), 1),
            "gamma":     round(_clamp(10 + _noise(4), 0, 100), 1),
            "composite": round(_mind_base),
        },
        "body": {
            "eda":       round(_eda_base, 1),
            "hr":        round(_hr_base),
            "temp":      round(_temp_base, 1),
            "composite": round(_body_base),
        },
        "environment": {
            "accel_x":   round(_accel_x, 3),
            "accel_y":   round(_accel_y, 3),
            "accel_z":   round(_accel_z, 3),
            "composite": round(_env_base),
        },
    }


@app.get("/eeg/insight")
def eeg_insight():
    global _insight_idx
    state = _insight_states[_insight_idx % len(_insight_states)]
    _insight_idx += 1
    return {
        "state":      state,
        "reason":     _insight_reasons[state],
        "confidence": round(0.75 + random.random() * 0.2, 2),
        "timestamp":  int(time.time() * 1000),
    }


@app.get("/eeg/narrative")
def eeg_narrative():
    global _narrative_idx
    text = _narratives[_narrative_idx % len(_narratives)]
    _narrative_idx += 1
    return {
        "text":      text,
        "timestamp": int(time.time() * 1000),
        "model":     "mock-llm",
    }
