"""
muse_test.py — Phase 1: Verify Muse 2 EEG streaming (Windows-fixed v3)

Architecture:
  muselsl.stream() uses bleak (async BLE/WinRT). On Windows + Python 3.10+,
  calling it from a background thread breaks the async loop. Fix: spawn it as
  a child process so it gets its own interpreter + event loop, exactly like
  the `muselsl stream` CLI does.

Changes from v2:
  - Subprocess stderr is visible (no longer suppressed) so BLE errors show up
  - Startup wait raised from 4 s → 9 s (GATT discovery on Windows is slow)
  - Script polls subprocess health; exits cleanly if child crashes
"""

import subprocess
import sys
import time

import numpy as np
from muselsl import list_muses
from pylsl import StreamInlet, resolve_byprop

CHANNELS    = ["TP9", "AF7", "AF8", "TP10"]
SAMPLE_RATE = 256   # Hz — stats block every ~1 second
STARTUP_WAIT = 9    # seconds to wait for BLE GATT + notification setup


def find_muse_address() -> str:
    print("🔍  Scanning for Muse devices …")
    muses = list_muses()
    if not muses:
        print(
            "\n❌  No Muse device found.\n"
            "    • Bluetooth ON? Headset powered (hold button until hum)?\n"
            "    • Disconnect from any phone app — BLE allows 1 connection at a time.\n"
        )
        sys.exit(1)
    address = muses[0]["address"]
    name    = muses[0].get("name", "Muse")
    print(f"✅  Found {name}  ({address})\n")
    return address


def start_stream_process(address: str) -> subprocess.Popen:
    """Spawn muselsl stream as a subprocess with visible stderr."""
    cmd = [sys.executable, "-m", "muselsl", "stream", "--address", address]
    print(f"🚀  Starting stream subprocess …")

    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.DEVNULL,   # muselsl stdout is noisy, hide it
        stderr=None,                  # ← let muselsl's BLE errors print to our terminal
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP,
    )

    # Give bleak enough time for: BLE connect + GATT service discovery +
    # enabling all EEG/gyro/acc characteristic notifications on Windows.
    print(f"⏳  Waiting {STARTUP_WAIT} s for BLE GATT setup …")
    for i in range(STARTUP_WAIT, 0, -1):
        if proc.poll() is not None:
            print(f"\n❌  Stream subprocess exited early (code {proc.returncode}).")
            print("    Check BLE errors printed above.")
            sys.exit(1)
        print(f"    {i} …", end="\r")
        time.sleep(1)
    print()

    if proc.poll() is not None:
        print(f"\n❌  Stream subprocess crashed (code {proc.returncode}).")
        sys.exit(1)

    return proc


def main():
    # 1. Discover headset
    address = find_muse_address()

    # 2. Start BLE stream in child process
    proc = start_stream_process(address)

    try:
        # 3. Resolve the LSL EEG outlet published by the child
        print("📡  Resolving LSL EEG stream (timeout 15 s) …")
        streams = resolve_byprop("type", "EEG", timeout=15)
        if not streams:
            print(
                "\n❌  LSL stream not found.\n"
                "    Fallback: open a second terminal and run:\n"
                "        muselsl stream\n"
                "    Then re-run this script.\n"
            )
            proc.terminate()
            sys.exit(1)

        inlet = StreamInlet(streams[0], max_chunklen=12)
        print("✅  Receiving EEG data — press Ctrl+C to stop.\n")
        print("─" * 70)

        # 4. Print every sample + per-second stats
        sample_count   = 0
        window: list[list[float]] = []
        last_health_chk = time.time()

        while True:
            # Check subprocess still alive every 5 s
            if time.time() - last_health_chk > 5:
                if proc.poll() is not None:
                    print(f"\n⚠️   Stream subprocess died (code {proc.returncode}). Stopping.")
                    break
                last_health_chk = time.time()

            sample, timestamp = inlet.pull_sample(timeout=1.0)
            if sample is None:
                continue

            vals = [f"{CHANNELS[i]}: {sample[i]:>8.2f}" for i in range(len(CHANNELS))]
            print(f"[{timestamp:.3f}]  " + " | ".join(vals))

            window.append(sample[: len(CHANNELS)])
            sample_count += 1

            if sample_count % SAMPLE_RATE == 0:
                arr = np.array(window[-SAMPLE_RATE:])
                elapsed = sample_count // SAMPLE_RATE
                print("\n" + "─" * 70)
                print(f"  📊  Stats — last {SAMPLE_RATE} samples  (≈{elapsed} s elapsed)")
                hdr = f"  {'Channel':<8} {'Min':>10} {'Max':>10} {'Mean':>10}"
                print(hdr)
                print("  " + "─" * (len(hdr) - 2))
                for i, ch in enumerate(CHANNELS):
                    col = arr[:, i]
                    print(f"  {ch:<8} {col.min():>10.2f} {col.max():>10.2f} {col.mean():>10.2f}")
                print("─" * 70 + "\n")

    except KeyboardInterrupt:
        print("\nStream stopped.")

    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    main()
