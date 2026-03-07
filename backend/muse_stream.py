"""
muse_stream.py — Phase 2: EEG Band Power + InfluxDB

Pipeline:
  Mind Monitor (phone)
    → OSC UDP /muse/eeg @ 256 Hz
    → buffer 256 samples (~1 second)
    → scipy.signal.welch PSD per channel
    → delta / theta / alpha / beta / gamma band power
    → InfluxDB Cloud (eeg_bands measurement, ~4 writes/sec)

Note: raw EEG is printed to terminal but NOT written to InfluxDB.
Writing 256 raw points/sec over HTTPS was overwhelming the connection
pool and mobile hotspot. The frontend only needs band powers.

Setup:
  cp .env.example .env  and fill in your InfluxDB credentials.
  Run:  python muse_stream.py
  Then tap Stream in Mind Monitor (phone hotspot required).
"""

import os
import time
import threading
import collections

import numpy as np
from scipy.signal import welch
from dotenv import load_dotenv
from pythonosc import dispatcher, osc_server
from influxdb_client import InfluxDBClient, Point, WritePrecision
from influxdb_client.client.write_api import WriteOptions

# ── Load config ───────────────────────────────────────────────────────────────
# Look for .env next to this script, no matter where you run from.
_env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if not os.path.exists(_env_path):
    print(
        f"\n❌  .env not found at {_env_path}\n"
        f"    Create it by running:\n"
        f"        copy .env.example .env    (Windows)\n"
        f"    Then fill in your InfluxDB credentials and retry.\n"
    )
    raise SystemExit(1)

load_dotenv(_env_path)

_REQUIRED = ["INFLUX_URL", "INFLUX_TOKEN", "INFLUX_ORG", "INFLUX_BUCKET"]
_missing  = [k for k in _REQUIRED if not os.getenv(k)]
if _missing:
    print(f"\n❌  Missing keys in .env: {', '.join(_missing)}\n"
          f"    Open {_env_path} and fill them in.\n")
    raise SystemExit(1)

INFLUX_URL    = os.environ["INFLUX_URL"]
INFLUX_TOKEN  = os.environ["INFLUX_TOKEN"]
INFLUX_ORG    = os.environ["INFLUX_ORG"]
INFLUX_BUCKET = os.environ["INFLUX_BUCKET"]

# ── Constants ─────────────────────────────────────────────────────────────────
OSC_IP      = "0.0.0.0"
OSC_PORT    = 5000
FS          = 256           # Muse 2 EEG sample rate (Hz)
WINDOW_SIZE = 256           # samples per band-power computation (~1 second)

CHANNELS = ["TP9", "AF7", "AF8", "TP10"]

BANDS = {
    "delta": (0.5, 4),
    "theta": (4,   8),
    "alpha": (8,  13),
    "beta":  (13, 30),
    "gamma": (30, 45),
}

# ── InfluxDB client (async batched — max 16 points per HTTP request) ──────────
_influx  = InfluxDBClient(url=INFLUX_URL, token=INFLUX_TOKEN, org=INFLUX_ORG)
_write   = _influx.write_api(write_options=WriteOptions(
    batch_size=16,         # flush after 16 points (4 channels × 4 s)
    flush_interval=4_000,  # or every 4 seconds, whichever comes first
    jitter_interval=500,   # spread flushes to avoid thundering herd
))

# ── Sample buffer  (256 slots per channel, deque auto-drops old samples) ──────
_lock    = threading.Lock()
_buffers = {ch: collections.deque(maxlen=WINDOW_SIZE) for ch in CHANNELS}
_sample_count = 0


# ── Band power helper ─────────────────────────────────────────────────────────
def _band_power(signal: np.ndarray, fs: int, fmin: float, fmax: float) -> float:
    """Return mean PSD power (µV²/Hz) in [fmin, fmax] using Welch's method."""
    freqs, psd = welch(signal, fs=fs, nperseg=min(len(signal), fs))
    mask = (freqs >= fmin) & (freqs <= fmax)
    if not mask.any():
        return 0.0
    return float(np.trapz(psd[mask], freqs[mask]))


# ── Write helpers ─────────────────────────────────────────────────────────────


def _write_bands(channel: str, signal: np.ndarray, ts_ns: int):
    """Write all five band powers for one channel to eeg_bands."""
    p = (
        Point("eeg_bands")
        .tag("channel", channel)
        .time(ts_ns, WritePrecision.NS)
    )
    for band, (lo, hi) in BANDS.items():
        power = _band_power(signal, FS, lo, hi)
        p = p.field(band, power)
    _write.write(bucket=INFLUX_BUCKET, org=INFLUX_ORG, record=p)


# ── OSC handler ───────────────────────────────────────────────────────────────
def handle_eeg(address: str, *args):
    global _sample_count

    if len(args) < 4:
        return

    sample = list(args[:4])
    ts_ns  = int(time.time_ns())

    # ── terminal output ───────────────────────────────────────────────────────
    vals = [f"{CHANNELS[i]}: {sample[i]:>8.2f}" for i in range(4)]
    print(f"[{ts_ns // 1_000_000_000}.{(ts_ns % 1_000_000_000):09d}]  "
          + " | ".join(vals))


    # ── buffer and compute bands every WINDOW_SIZE samples ───────────────────
    with _lock:
        for ch, val in zip(CHANNELS, sample):
            _buffers[ch].append(val)
        _sample_count += 1
        count  = _sample_count
        ready  = len(_buffers[CHANNELS[0]]) == WINDOW_SIZE

    if ready and count % WINDOW_SIZE == 0:
        _compute_and_write_bands(ts_ns)


def _compute_and_write_bands(ts_ns: int):
    with _lock:
        snapshots = {ch: np.array(list(_buffers[ch])) for ch in CHANNELS}

    print("\n" + "─" * 72)
    print(f"  📊  Band power (µV²/Hz)  —  {time.strftime('%H:%M:%S')}")
    hdr = f"  {'Channel':<8} {'delta':>10} {'theta':>10} {'alpha':>10} {'beta':>10} {'gamma':>10}"
    print(hdr)
    print("  " + "─" * (len(hdr) - 2))

    for ch in CHANNELS:
        sig    = snapshots[ch]
        powers = {b: _band_power(sig, FS, lo, hi) for b, (lo, hi) in BANDS.items()}
        row    = " ".join(f"{powers[b]:>10.4f}" for b in BANDS)
        print(f"  {ch:<8} {row}")

        try:
            with _lock:
                snap = snapshots[ch]
            _write_bands(ch, snap, ts_ns)
        except Exception as e:
            print(f"  ⚠️  InfluxDB write error (bands/{ch}): {e}")

    print("─" * 72 + "\n")


# ── Main ──────────────────────────────────────────────────────────────────────
def main():
    print("=" * 72)
    print("  Muse 2 EEG Stream  →  Band Power  →  InfluxDB Cloud")
    print("=" * 72)
    print(f"\n  Bucket : {INFLUX_BUCKET}  @  {INFLUX_URL}")
    print(f"  OSC    : {OSC_IP}:{OSC_PORT}")
    print("\n  Waiting for Mind Monitor …  (Ctrl+C to stop)\n")
    print("─" * 72)

    d = dispatcher.Dispatcher()
    d.map("/muse/eeg", handle_eeg)
    d.set_default_handler(lambda addr, *a: None)

    server = osc_server.ThreadingOSCUDPServer((OSC_IP, OSC_PORT), d)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStream stopped.")
    finally:
        server.server_close()
        _write.close()
        _influx.close()


if __name__ == "__main__":
    main()
