#!/usr/bin/env bash
# e2e-spotless.sh — Reset emulator data and run the full Detox E2E suite.
#
# Assumes Metro bundler and Firebase Emulator are already running.
# Use scripts/run-e2e.sh instead if you need to start them from scratch.
#
# Usage:
#   ./scripts/e2e-spotless.sh
#   ./scripts/e2e-spotless.sh --testPathPattern 07
#
# What it does:
#   1. Clears all Firestore collections + Auth users in the emulator.
#   2. Re-seeds hermetic test data (artist, client, slot, conversation).
#   3. Runs all 16 Detox tests in order (01 → 16).
#      Tests 07 + 08 must run sequentially (07 creates a booking, 08 confirms it).

set -euo pipefail

export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
export ANDROID_HOME="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
export PATH="${ANDROID_SDK_ROOT}/platform-tools:${ANDROID_SDK_ROOT}/tools:${PATH}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${PROJECT_ROOT}"

# ── Verify emulator is reachable ─────────────────────────────────────────────

echo "🔍 Checking Firebase Emulator (http://127.0.0.1:9099)..."
if ! curl -sf "http://127.0.0.1:9099" -o /dev/null 2>/dev/null; then
  echo "ERROR: Firebase Emulator is not running."
  echo "       Start it first with:  firebase emulators:start --only auth,firestore"
  exit 1
fi
echo "   ✓ Emulator reachable."

echo ""
echo "🔍 Checking Metro bundler (http://localhost:8081/status)..."
if ! curl -sf "http://localhost:8081/status" -o /dev/null 2>/dev/null; then
  echo "ERROR: Metro is not running."
  echo "       Start it first with:  npx expo start --port 8081"
  exit 1
fi
echo "   ✓ Metro reachable."

# ── Reset + re-seed ───────────────────────────────────────────────────────────

echo ""
echo "🌱 Resetting emulator data and re-seeding..."
node "${SCRIPT_DIR}/seed-emulator.mjs"
echo "   ✓ Seed complete."

# ── Run Detox ─────────────────────────────────────────────────────────────────

echo ""
echo "🚀 Running full Detox suite (01 → 16)..."
echo "────────────────────────────────────────────────────────────────────────"
exec npx detox test -c android.emu.debug "$@"
