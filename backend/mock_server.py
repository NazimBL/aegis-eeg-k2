"""
mock_server.py — Phase 3: Mock EEG API (no hardware, no InfluxDB)

Identical endpoints to api_server.py but returns Gaussian noise.
Your friend can develop the frontend RIGHT NOW without needing
the headset or InfluxDB running.

Run:
  uvicorn mock_server:app --host 0.0.0.0 --port 8000 --reload
"""

import time
import random
import math

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

CHANNELS = ["TP9", "AF7", "AF8", "TP10"]
BANDS    = ["delta", "theta", "alpha", "beta", "gamma"]

# Band baseline µV²/Hz values — loosely realistic resting brain
_BAND_MEANS = {
    "delta": 3.0,
    "theta": 1.5,
    "alpha": 2.0,   # highest at rest / eyes closed
    "beta":  0.8,
    "gamma": 0.3,
}
_BAND_STD = 0.4


def _gauss(mean: float = 0.0, std: float = 15.0) -> float:
    return random.gauss(mean, std)


def _band_val(band: str) -> float:
    """Always positive, slightly jittered around realistic resting values."""
    return max(0.01, random.gauss(_BAND_MEANS[band], _BAND_STD))


app = FastAPI(title="Aegis EEG API — MOCK", version="1.0.0-mock")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "time": time.time()}


@app.get("/eeg/raw")
def eeg_raw():
    return {
        "timestamp": time.time(),
        "channels": {ch: round(_gauss(0, 15), 3) for ch in CHANNELS},
    }


@app.get("/eeg/bands")
def eeg_bands():
    return {
        "timestamp": time.time(),
        "bands": {
            ch: {band: round(_band_val(band), 4) for band in BANDS}
            for ch in CHANNELS
        },
    }
