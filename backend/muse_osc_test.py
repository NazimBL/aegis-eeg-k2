"""
muse_osc_test.py — Phase 1: Verify Muse 2 streaming (EEG + Accel + Gyro)
via Mind Monitor OSC

Why OSC instead of direct BLE?
  The Windows WinRT BLE stack cancels GATT service discovery on many laptop
  Bluetooth adapters (known driver incompatibility). Mind Monitor connects
  flawlessly and forwards all sensor data over OSC UDP to any IP on the
  same network.

Setup (one time):
  1. Turn on phone Mobile Hotspot → connect laptop to it (avoids AP isolation
     on university WiFi).
  2. Find laptop IP on hotspot:  ipconfig | findstr IPv4  (look for 192.168.x.x)
  3. Mind Monitor → Settings → OSC Stream Host IP = <laptop hotspot IP>
     OSC Port = 5000
  4. Enable EEG, Accelerometer, Gyroscope toggles in Mind Monitor.
  5. Run this script, then tap Stream in Mind Monitor.
"""

import time
import threading
import numpy as np
from pythonosc import dispatcher, osc_server

# ── Config ────────────────────────────────────────────────────────────────────
OSC_IP   = "0.0.0.0"
OSC_PORT = 5000

EEG_CH   = ["TP9", "AF7", "AF8", "TP10"]
ACC_CH   = ["Acc_X", "Acc_Y", "Acc_Z"]
GYRO_CH  = ["Gyr_X", "Gyr_Y", "Gyr_Z"]
EEG_RATE = 256  # Hz — stats every 256 EEG samples (~1 s)
IMU_RATE = 52   # Hz — stats every 52 IMU samples (~1 s)

# ── Shared state ──────────────────────────────────────────────────────────────
_lock      = threading.Lock()
eeg_count  = 0
imu_count  = 0
eeg_window: list = []
acc_window: list = []
gyro_window: list = []


# ── Helpers ───────────────────────────────────────────────────────────────────
def _print_stats(label: str, channels: list, window: list, elapsed_s: int):
    arr = np.array(window)
    print("\n" + "─" * 72)
    print(f"  📊  {label}  |  last {len(window)} samples  (≈{elapsed_s} s)")
    hdr = f"  {'Channel':<8} {'Min':>10} {'Max':>10} {'Mean':>10}"
    print(hdr)
    print("  " + "─" * (len(hdr) - 2))
    for i, ch in enumerate(channels):
        col = arr[:, i]
        print(f"  {ch:<8} {col.min():>10.3f} {col.max():>10.3f} {col.mean():>10.3f}")
    print("─" * 72 + "\n")


# ── OSC handlers ──────────────────────────────────────────────────────────────
def handle_eeg(address: str, *args):
    global eeg_count
    if len(args) < 4:
        return
    sample = list(args[:4])
    ts     = time.time()

    vals = [f"{EEG_CH[i]}: {sample[i]:>8.2f}" for i in range(4)]
    print(f"[EEG {ts:.3f}]  " + " | ".join(vals))

    with _lock:
        eeg_window.append(sample)
        eeg_count += 1
        count = eeg_count

    if count % EEG_RATE == 0:
        with _lock:
            recent = list(eeg_window[-EEG_RATE:])
        _print_stats("EEG — µV", EEG_CH, recent, count // EEG_RATE)


def handle_acc(address: str, *args):
    global imu_count
    if len(args) < 3:
        return
    sample = list(args[:3])
    ts     = time.time()

    vals = [f"{ACC_CH[i]}: {sample[i]:>7.4f}" for i in range(3)]
    print(f"[ACC {ts:.3f}]  " + " | ".join(vals) + "  g")

    with _lock:
        acc_window.append(sample)
        imu_count += 1
        count = imu_count

    if count % IMU_RATE == 0:
        with _lock:
            recent = list(acc_window[-IMU_RATE:])
        _print_stats("ACC — g", ACC_CH, recent, count // IMU_RATE)


def handle_gyro(address: str, *args):
    if len(args) < 3:
        return
    sample = list(args[:3])
    ts     = time.time()

    vals = [f"{GYRO_CH[i]}: {sample[i]:>8.2f}" for i in range(3)]
    print(f"[GYR {ts:.3f}]  " + " | ".join(vals) + "  °/s")

    with _lock:
        gyro_window.append(sample)


# ── Main ──────────────────────────────────────────────────────────────────────
def main():
    print("=" * 72)
    print("  Muse 2 — EEG + Accelerometer + Gyroscope  (Mind Monitor OSC)")
    print("=" * 72)
    print(f"\n  Listening on  {OSC_IP}:{OSC_PORT}")
    print("  Waiting for Mind Monitor to stream …  (Ctrl+C to stop)\n")
    print("─" * 72)

    d = dispatcher.Dispatcher()
    d.map("/muse/eeg",  handle_eeg)
    d.map("/muse/acc",  handle_acc)
    d.map("/muse/gyro", handle_gyro)
    d.set_default_handler(lambda addr, *a: None)

    server = osc_server.ThreadingOSCUDPServer((OSC_IP, OSC_PORT), d)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStream stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
