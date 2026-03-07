"""
api_server.py — Phase 3: FastAPI REST API over InfluxDB Cloud

Endpoints:
  GET /health          → liveness check
  GET /eeg/raw         → latest raw EEG sample (last value per channel)
  GET /eeg/bands       → latest band powers  (last value per channel × band)

Run:
  uvicorn api_server:app --host 0.0.0.0 --port 8000 --reload

Config: loads INFLUX_* from .env (same file as muse_stream.py)
"""

import os
import time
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
app = FastAPI(title="Aegis EEG API", version="1.0.0")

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


# ── Endpoints ──────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok", "time": time.time()}


@app.get("/eeg/raw")
def eeg_raw():
    """Latest raw EEG sample — one value per channel."""
    flux = f"""
        from(bucket: "{INFLUX_BUCKET}")
          |> range(start: -30s)
          |> filter(fn: (r) => r._measurement == "eeg_raw")
          |> last()
    """
    tables = _query(flux)

    channels: dict[str, float] = {}
    timestamp: float = 0.0

    for table in tables:
        for record in table.records:
            field = record.get_field()
            if field in CHANNELS:
                channels[field] = record.get_value()
                ts = record.get_time()
                if ts:
                    timestamp = ts.timestamp()

    return {"timestamp": timestamp, "channels": channels}


@app.get("/eeg/bands")
def eeg_bands():
    """Latest brainwave band powers — all 5 bands for each of the 4 channels."""
    flux = f"""
        from(bucket: "{INFLUX_BUCKET}")
          |> range(start: -30s)
          |> filter(fn: (r) => r._measurement == "eeg_bands")
          |> last()
    """
    tables = _query(flux)

    bands: dict[str, dict[str, float]] = {}
    timestamp: float = 0.0

    for table in tables:
        for record in table.records:
            ch   = record.values.get("channel", "")
            band = record.get_field()
            if ch in CHANNELS and band in BANDS:
                bands.setdefault(ch, {})[band] = record.get_value()
                ts = record.get_time()
                if ts:
                    timestamp = max(timestamp, ts.timestamp())

    return {"timestamp": timestamp, "bands": bands}
