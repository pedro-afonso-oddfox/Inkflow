#!/usr/bin/env bash
# run-maestro.sh — Start Firebase Emulator + Metro, seed test data, then run Maestro E2E tests.
#
# Usage:
#   ./scripts/run-maestro.sh [maestro args...]
#
# Examples:
#   ./scripts/run-maestro.sh test .maestro/flows/01_guest_explore.yaml
#   ./scripts/run-maestro.sh test .maestro/flows/
#
# How it works:
#   1. Starts the Firebase Emulator (Auth + Firestore) in the background.
#   2. Waits until the emulator Auth endpoint is reachable.
#   3. Appends EXPO_PUBLIC_USE_EMULATOR=true to .env.local so the Metro bundle
#      connects to the local emulator instead of the cloud Firebase backend.
#   4. Starts Metro with --clear (so it re-reads the updated env var) in the background.
#   5. Runs the seed script to populate the emulator with hermetic test data.
#   6. Waits for the Metro JS bundle to load on the Android emulator via adb logcat.
#   7. Runs Maestro with the provided arguments.
#   8. On EXIT (success or failure) the trap cleans up: kills the emulator and Metro,
#      and removes the EXPO_PUBLIC_USE_EMULATOR line from .env.local.
#
# Prerequisites:
#   - firebase CLI installed and `firebase emulators:start` works in this project
#   - npx expo and an Android emulator/device connected (adb devices)
#   - firebase-admin installed: npm install --save-dev firebase-admin
#     (or globally: npm install -g firebase-admin)
#
# Environment variables:
#   APP_ID             Android package name (default: com.inkflow.app)
#   WARM_UP_TIMEOUT    Seconds to wait for JS bundle to load (default: 180)
#   EMULATOR_TIMEOUT   Seconds to wait for Firebase Emulator to be ready (default: 60)

set -euo pipefail

APP_ID="${APP_ID:-com.inkflow.app}"
WARM_UP_TIMEOUT="${WARM_UP_TIMEOUT:-180}"
EMULATOR_TIMEOUT="${EMULATOR_TIMEOUT:-60}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${PROJECT_ROOT}/.env.local"
EMULATOR_LOG="/tmp/firebase-emulator.log"
METRO_LOG="/tmp/metro.log"

# PIDs to clean up
EMULATOR_PID=""
METRO_PID=""

# ── Cleanup trap ───────────────────────────────────────────────────────────────
# Runs on EXIT (normal, error, or Ctrl-C) so resources are always released.

cleanup() {
  echo ""
  echo "── Cleanup ──────────────────────────────────────────────────────────────"

  # Remove EXPO_PUBLIC_USE_EMULATOR from .env.local
  if [[ -f "${ENV_FILE}" ]]; then
    # Use a temp file to avoid in-place sed portability issues on macOS
    grep -v '^EXPO_PUBLIC_USE_EMULATOR=' "${ENV_FILE}" > "${ENV_FILE}.tmp" || true
    mv "${ENV_FILE}.tmp" "${ENV_FILE}"
    echo "  Removed EXPO_PUBLIC_USE_EMULATOR from .env.local"
  fi

  # Kill Metro (expo start)
  if [[ -n "${METRO_PID}" ]] && kill -0 "${METRO_PID}" 2>/dev/null; then
    kill "${METRO_PID}" 2>/dev/null || true
    echo "  Stopped Metro (PID ${METRO_PID})"
  fi

  # Kill Firebase Emulator
  if [[ -n "${EMULATOR_PID}" ]] && kill -0 "${EMULATOR_PID}" 2>/dev/null; then
    kill "${EMULATOR_PID}" 2>/dev/null || true
    echo "  Stopped Firebase Emulator (PID ${EMULATOR_PID})"
  fi

  echo "────────────────────────────────────────────────────────────────────────"
}

trap cleanup EXIT

# ── Check prerequisites ────────────────────────────────────────────────────────

if [[ $# -eq 0 ]]; then
  echo "Usage: $0 [maestro args...]"
  echo ""
  echo "Examples:"
  echo "  $0 test .maestro/flows/01_guest_explore.yaml"
  echo "  $0 test .maestro/flows/"
  echo ""
  echo "Environment variables:"
  echo "  APP_ID=com.inkflow.app    Android package name"
  echo "  WARM_UP_TIMEOUT=180       Seconds to wait for JS bundle to load"
  echo "  EMULATOR_TIMEOUT=60       Seconds to wait for Firebase Emulator to start"
  exit 1
fi

if ! command -v firebase &>/dev/null; then
  echo "ERROR: 'firebase' CLI not found in PATH."
  echo "  Install it: npm install -g firebase-tools"
  exit 1
fi

if ! command -v node &>/dev/null; then
  echo "ERROR: 'node' not found in PATH."
  exit 1
fi

# ── Step 1: Start Firebase Emulator ───────────────────────────────────────────

echo "🔥 Starting Firebase Emulator (Auth:9099 + Firestore:8080)..."
cd "${PROJECT_ROOT}"
firebase emulators:start --only auth,firestore > "${EMULATOR_LOG}" 2>&1 &
EMULATOR_PID=$!
echo "   Emulator PID: ${EMULATOR_PID} (logs: ${EMULATOR_LOG})"

# ── Step 2: Wait for Emulator Auth endpoint to be reachable ───────────────────

echo "   Waiting for emulator to be ready (timeout: ${EMULATOR_TIMEOUT}s)..."
emulator_ready=0
emulator_start=$(date +%s)

while true; do
  elapsed=$(( $(date +%s) - emulator_start ))

  if ! kill -0 "${EMULATOR_PID}" 2>/dev/null; then
    echo "ERROR: Firebase Emulator process exited unexpectedly."
    echo "       Check ${EMULATOR_LOG} for details."
    exit 1
  fi

  if curl -sf "http://127.0.0.1:9099" -o /dev/null 2>/dev/null; then
    emulator_ready=1
    echo "   Firebase Emulator is ready! (${elapsed}s)"
    break
  fi

  if (( elapsed >= EMULATOR_TIMEOUT )); then
    break
  fi

  sleep 1
done

if [[ ${emulator_ready} -eq 0 ]]; then
  echo "ERROR: Firebase Emulator did not become ready within ${EMULATOR_TIMEOUT}s."
  echo "       Check ${EMULATOR_LOG} for details."
  exit 1
fi

# ── Step 3: Set EXPO_PUBLIC_USE_EMULATOR=true in .env.local ───────────────────

echo ""
echo "📝 Enabling emulator mode in .env.local..."
# Remove any existing line first to avoid duplicates, then append
if [[ -f "${ENV_FILE}" ]]; then
  grep -v '^EXPO_PUBLIC_USE_EMULATOR=' "${ENV_FILE}" > "${ENV_FILE}.tmp" || true
  mv "${ENV_FILE}.tmp" "${ENV_FILE}"
fi
echo "EXPO_PUBLIC_USE_EMULATOR=true" >> "${ENV_FILE}"
echo "   EXPO_PUBLIC_USE_EMULATOR=true added to .env.local"

# ── Step 4: Start Metro with --clear ──────────────────────────────────────────
# --clear forces Metro to re-bundle and pick up the updated env var.

echo ""
echo "🚇 Starting Metro bundler (--clear)..."
npx expo start --android --clear > "${METRO_LOG}" 2>&1 &
METRO_PID=$!
echo "   Metro PID: ${METRO_PID} (logs: ${METRO_LOG})"

# ── Step 5: Run seed script ────────────────────────────────────────────────────

echo ""
echo "🌱 Seeding emulator with test data..."
node "${SCRIPT_DIR}/seed-emulator.mjs"
echo "   Seed complete."

# ── Step 6: Wait for JS bundle to load on the Android device ──────────────────
#
# Signal: ReactNative logs "Running \"main\"" to logcat when the JS engine
# starts executing the bundle.  This is the definitive proof that Metro
# compiled successfully and the device downloaded the bundle.

if ! command -v adb &>/dev/null; then
  echo ""
  echo "WARNING: adb not found — skipping warm-up, running Maestro directly."
  echo ""
  exec maestro "$@"
fi

if ! adb get-state &>/dev/null; then
  echo ""
  echo "WARNING: No Android device/emulator connected — skipping warm-up."
  echo ""
  exec maestro "$@"
fi

echo ""
echo "🔥 Warming up Metro bundle on device (timeout: ${WARM_UP_TIMEOUT}s)..."
echo "   Launching ${APP_ID} to trigger bundle compilation + download..."

# Clear stale logcat entries so we don't match a previous run
adb logcat -c 2>/dev/null || true

# Launch the app (equivalent to tapping the icon)
adb shell monkey -p "${APP_ID}" -c android.intent.category.LAUNCHER 1 \
  --pct-syskeys 0 -v 2>/dev/null | grep -v "^#\|^:" || true

echo "   Watching adb logcat for JS bundle load signal..."

warm_up_start=$(date +%s)
ready=0

while IFS= read -r line; do
  # React Native logs this when the JS engine starts executing the bundle
  if echo "${line}" | grep -qE 'Running "main"|js app started|JSBundleClient|BUNDLE_LOADED'; then
    elapsed=$(( $(date +%s) - warm_up_start ))
    echo "   JS bundle loaded on device! (${elapsed}s)"
    ready=1
    break
  fi

  if (( $(date +%s) - warm_up_start >= WARM_UP_TIMEOUT )); then
    break
  fi
done < <(
  timeout "${WARM_UP_TIMEOUT}" \
    adb logcat ReactNativeJS:V ReactNative:V chromium:S *:S 2>/dev/null \
  || true
)

if [[ ${ready} -eq 0 ]]; then
  elapsed=$(( $(date +%s) - warm_up_start ))
  echo "WARNING: Warm-up timed out after ${elapsed}s — proceeding anyway."
  echo "   (If flows fail at the welcome screen, Metro may still be compiling.)"
fi

# ── Step 7: Run Maestro ────────────────────────────────────────────────────────

echo ""
echo "🚀 Starting Maestro: maestro $*"
echo "────────────────────────────────────────────────────────────────────────"
exec maestro "$@"
