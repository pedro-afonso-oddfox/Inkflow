#!/usr/bin/env bash
# run-e2e.sh — Start Metro + Firebase Emulator, seed test data, then run Detox E2E tests.
#
# Usage:
#   ./scripts/run-e2e.sh [--build] [detox test args...]
#
# Examples:
#   ./scripts/run-e2e.sh --build --configuration android.emu.debug   # first run
#   ./scripts/run-e2e.sh --configuration android.emu.debug            # subsequent runs
#   ./scripts/run-e2e.sh --configuration android.emu.debug --testPathPattern 01_guest
#
# How it works:
#   1. Sets EXPO_PUBLIC_USE_EMULATOR=true in .env.local.
#   2. (--build only) Compiles the native Android APK.
#   3. Starts Metro bundler in the background on port 8081.
#      The debug APK always fetches its JS bundle from Metro at runtime;
#      EXPO_PUBLIC_USE_EMULATOR is baked in at bundle time by Metro — not at APK compile time.
#   4. Starts the Firebase Emulator (Auth:9099 + Firestore:8080).
#   5. Seeds the emulator with hermetic test data.
#   6. Runs Detox (which sets up adb reverse tcp:8081 via reversePorts).
#   7. On EXIT: kills Metro + Firebase emulator, removes EXPO_PUBLIC_USE_EMULATOR.
#
# Prerequisites:
#   - firebase CLI installed  (npm install -g firebase-tools)
#   - Android emulator booted (adb devices shows a device)
#   - AVD name matches DETOX_AVD_NAME (default: Pixel_8)
#   - First run: pass --build to compile the native APK
#
# Environment variables:
#   DETOX_AVD_NAME     AVD name passed to Detox (default: Pixel_8)
#   METRO_TIMEOUT      Seconds to wait for Metro to start (default: 120)
#   EMULATOR_TIMEOUT   Seconds to wait for Firebase Emulator (default: 60)

set -euo pipefail

# Android SDK — Detox requires ANDROID_SDK_ROOT to locate adb
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
export ANDROID_HOME="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
export PATH="${ANDROID_SDK_ROOT}/platform-tools:${ANDROID_SDK_ROOT}/tools:${PATH}"

METRO_TIMEOUT="${METRO_TIMEOUT:-120}"
EMULATOR_TIMEOUT="${EMULATOR_TIMEOUT:-60}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${PROJECT_ROOT}/.env.local"
METRO_LOG="/tmp/inkflow-metro.log"
FIREBASE_LOG="/tmp/inkflow-firebase.log"

METRO_PID=""
FIREBASE_PID=""

# ── Parse --build flag ────────────────────────────────────────────────────────

BUILD=0
DETOX_ARGS=()
for arg in "$@"; do
  if [[ "$arg" == "--build" ]]; then
    BUILD=1
  else
    DETOX_ARGS+=("$arg")
  fi
done

# ── Cleanup on exit ───────────────────────────────────────────────────────────

cleanup() {
  echo ""
  echo "── Cleanup ──────────────────────────────────────────────────────────────"

  if [[ -n "${METRO_PID}" ]] && kill -0 "${METRO_PID}" 2>/dev/null; then
    kill "${METRO_PID}" 2>/dev/null || true
    echo "  Stopped Metro bundler (PID ${METRO_PID})"
  fi

  if [[ -n "${FIREBASE_PID}" ]] && kill -0 "${FIREBASE_PID}" 2>/dev/null; then
    kill "${FIREBASE_PID}" 2>/dev/null || true
    echo "  Stopped Firebase Emulator (PID ${FIREBASE_PID})"
  fi

  if [[ -f "${ENV_FILE}" ]]; then
    grep -v '^EXPO_PUBLIC_USE_EMULATOR=' "${ENV_FILE}" > "${ENV_FILE}.tmp" || true
    mv "${ENV_FILE}.tmp" "${ENV_FILE}"
    echo "  Removed EXPO_PUBLIC_USE_EMULATOR from .env.local"
  fi

  echo "────────────────────────────────────────────────────────────────────────"
}

trap cleanup EXIT

cd "${PROJECT_ROOT}"

# ── Step 1: Enable emulator mode (Metro reads this when it bundles) ───────────

echo "📝 Setting EXPO_PUBLIC_USE_EMULATOR=true in .env.local..."
if [[ -f "${ENV_FILE}" ]]; then
  grep -v '^EXPO_PUBLIC_USE_EMULATOR=' "${ENV_FILE}" > "${ENV_FILE}.tmp" || true
  mv "${ENV_FILE}.tmp" "${ENV_FILE}"
fi
echo "EXPO_PUBLIC_USE_EMULATOR=true" >> "${ENV_FILE}"
echo "   Done."

# ── Step 2: Build native APK (first run only) ─────────────────────────────────

if [[ ${BUILD} -eq 1 ]]; then
  echo ""
  echo "🔨 Building debug APK..."
  npx detox build --configuration android.emu.debug
  echo "   Build complete."
fi

# ── Step 3: Start Metro bundler ───────────────────────────────────────────────

echo ""
echo "⚡ Starting Metro bundler on port 8081..."
npx expo start --port 8081 > "${METRO_LOG}" 2>&1 &
METRO_PID=$!
echo "   Metro PID: ${METRO_PID} (logs: ${METRO_LOG})"

echo "   Waiting for Metro (timeout: ${METRO_TIMEOUT}s)..."
metro_ready=0
metro_start=$(date +%s)

while true; do
  elapsed=$(( $(date +%s) - metro_start ))
  if ! kill -0 "${METRO_PID}" 2>/dev/null; then
    echo "ERROR: Metro exited unexpectedly. Check ${METRO_LOG}"
    tail -20 "${METRO_LOG}"
    exit 1
  fi
  if curl -sf "http://localhost:8081/status" -o /dev/null 2>/dev/null; then
    metro_ready=1
    echo "   Metro ready (${elapsed}s)"
    break
  fi
  if (( elapsed >= METRO_TIMEOUT )); then break; fi
  sleep 2
done

if [[ ${metro_ready} -eq 0 ]]; then
  echo "ERROR: Metro did not start within ${METRO_TIMEOUT}s"
  tail -20 "${METRO_LOG}"
  exit 1
fi

# ── Step 4: Start Firebase Emulator ──────────────────────────────────────────

echo ""
echo "🔥 Starting Firebase Emulator (Auth:9099 + Firestore:8080)..."
firebase emulators:start --only auth,firestore > "${FIREBASE_LOG}" 2>&1 &
FIREBASE_PID=$!
echo "   Emulator PID: ${FIREBASE_PID} (logs: ${FIREBASE_LOG})"

echo "   Waiting for emulator (timeout: ${EMULATOR_TIMEOUT}s)..."
emulator_ready=0
emulator_start=$(date +%s)

while true; do
  elapsed=$(( $(date +%s) - emulator_start ))
  if ! kill -0 "${FIREBASE_PID}" 2>/dev/null; then
    echo "ERROR: Firebase Emulator exited unexpectedly. Check ${FIREBASE_LOG}"
    tail -20 "${FIREBASE_LOG}"
    exit 1
  fi
  if curl -sf "http://127.0.0.1:9099" -o /dev/null 2>/dev/null; then
    emulator_ready=1
    echo "   Firebase Emulator ready (${elapsed}s)"
    break
  fi
  if (( elapsed >= EMULATOR_TIMEOUT )); then break; fi
  sleep 1
done

if [[ ${emulator_ready} -eq 0 ]]; then
  echo "ERROR: Firebase Emulator did not become ready within ${EMULATOR_TIMEOUT}s"
  tail -20 "${FIREBASE_LOG}"
  exit 1
fi

# ── Step 5: Seed test data ────────────────────────────────────────────────────

echo ""
echo "🌱 Seeding emulator with hermetic test data..."
node "${SCRIPT_DIR}/seed-emulator.mjs"
echo "   Seed complete."

# ── Step 6: Run Detox ─────────────────────────────────────────────────────────

echo ""
echo "🚀 Running Detox: detox test ${DETOX_ARGS[*]:-}"
echo "────────────────────────────────────────────────────────────────────────"
exec npx detox test "${DETOX_ARGS[@]}"
