"""
muse_osc_test.py — Phase 1 (OSC path): Verify Muse 2 EEG via Mind Monitor

Why OSC instead of direct BLE?
  The Windows WinRT BLE stack cancels the GATT service discovery call
  (get_gatt_services_async) on many laptop Bluetooth adapters — a known driver
  incompatibility that no bleak version can work around without Visual Studio.

  Mind Monitor (Android/iOS) connects to the Muse 2 flawlessly and can forward
  all EEG data over OSC (UDP) to any IP on the same WiFi network.
  This script is the OSC receiver.

Setup (one time):
  1. Connect phone + laptop to the SAME WiFi network.
  2. In Mind Monitor → Menu → Settings → OSC Stream Host IP
     → enter YOUR LAPTOP'S IP (find it: ipconfig | findstr IPv4)
  3. OSC Port: 5000  (default — must match OSC_PORT below)
  4. Make sure "Stream" toggle is ON in Mind Monitor.
  5. Run this script, then tap Record/Stream in Mind Monitor.
"""

import sys
import time
import threading
import numpy as np
from pythonosc import dispatcher, osc_server

# ── Config ────────────────────────────────────────────────────────────────────
OSC_IP   = "0.0.0.0"   # listen on all interfaces
OSC_PORT = 5000         # must match Mind Monitor OSC port setting

CHANNELS    = ["TP9", "AF7", "AF8", "TP10"]
SAMPLE_RATE = 256       # Muse 2 EEG sample rate (Hz)

# ── Shared state ───────────────────────────────────────────────────────────────
sample_count = 0
window: list[list[float]] = []
lock = threading.Lock()


def handle_eeg(address: str, *args):
    """Handler for /muse/eeg OSC messages.

    Mind Monitor sends:  /muse/eeg  TP9  AF7  AF8  TP10  (µV, float each)
    """
    global sample_count

    if len(args) < 4:
        return  # skip malformed packets

    sample    = list(args[:4])
    timestamp = time.time()

    # Per-sample line
    vals = [f"{CHANNELS[i]}: {sample[i]:>8.2f}" for i in range(4)]
    print(f"[{timestamp:.3f}]  " + " | ".join(vals))

    with lock:
        window.append(sample)
        sample_count += 1
        current_count = sample_count

    # Stats block every 256 samples (~1 second)
    if current_count % SAMPLE_RATE == 0:
        with lock:
            recent = window[-SAMPLE_RATE:]
        arr     = np.array(recent)
        elapsed = current_count // SAMPLE_RATE
        print("\n" + "─" * 70)
        print(f"  📊  Stats — last {SAMPLE_RATE} samples  (≈{elapsed} s elapsed)")
        hdr = f"  {'Channel':<8} {'Min':>10} {'Max':>10} {'Mean':>10}"
        print(hdr)
        print("  " + "─" * (len(hdr) - 2))
        for i, ch in enumerate(CHANNELS):
            col = arr[:, i]
            print(f"  {ch:<8} {col.min():>10.2f} {col.max():>10.2f} {col.mean():>10.2f}")
        print("─" * 70 + "\n")


def handle_any(address: str, *args):
    """Catch-all: print non-EEG messages at startup so you can see what's arriving."""
    # Only log the first few of each address to avoid flooding
    pass   # uncomment below to debug all OSC messages:
    # print(f"[OSC] {address}  {args}")


def main():
    print("=" * 70)
    print("  Muse 2 EEG — Mind Monitor OSC Receiver")
    print("=" * 70)
    print(f"\n  Listening for OSC on  {OSC_IP}:{OSC_PORT}")
    print()
    print("  ⚠️  Make sure:")
    print("    1. Phone and laptop are on the SAME WiFi network")
    print("    2. Mind Monitor → Settings → OSC Stream Host IP = THIS laptop's IP")
    print("    3. OSC Port is set to", OSC_PORT)
    print("    4. You tap Start in Mind Monitor after this script is running\n")
    print("  Press Ctrl+C to stop.\n")
    print("─" * 70)

    d = dispatcher.Dispatcher()
    d.map("/muse/eeg", handle_eeg)
    d.set_default_handler(handle_any)

    server = osc_server.ThreadingOSCUDPServer((OSC_IP, OSC_PORT), d)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStream stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
