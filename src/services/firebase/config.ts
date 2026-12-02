/**
 * FIREBASE CONFIGURATION
 *
 * 📚 LESSON: Firebase is our backend-as-a-service.
 * Instead of building our own server, Firebase gives us:
 * - Authentication (login/register/OAuth)
 * - Firestore (real-time NoSQL database)
 * - Storage (for images and videos)
 * - Cloud Functions (server-side logic)
 * - Push Notifications (via FCM)
 *
 * TO SET UP:
 * 1. Go to https://console.firebase.google.com
 * 2. Create a new project called "inkflow"
 * 3. Add a web app (the React Native SDK uses the web SDK)
 * 4. Copy your config values to .env.local
 *
 * IMPORTANT: Never commit your .env.local file to git!
 * The config values are not super-secret (they're in the compiled app anyway)
 * but it's good practice to keep them out of git history.
 */

import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  memoryLruGarbageCollector,
  connectFirestoreEmulator,
} from "firebase/firestore";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { initializeAuth, getAuth, connectAuthEmulator } from "@firebase/auth";
// getReactNativePersistence is only available via the react-native export condition
// (Metro resolves this correctly at runtime; tsc resolves the browser types instead).
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { getReactNativePersistence } = require("@firebase/auth") as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => any;
};
import { initializeAppCheck, CustomProvider } from "firebase/app-check";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
// @react-native-firebase/app-check is a native module — not available in Expo Go.
// Loaded lazily inside the App Check guard so Expo Go doesn't crash on import.
let rnfbAppCheck: typeof import("@react-native-firebase/app-check").default | null = null;

// 📖 These values come from your Firebase console
// We'll load them from environment variables for security
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// 📖 Capture apps BEFORE calling initializeApp so we can tell whether this
// is the first initialization or a hot-reload re-run.
const existingApps = getApps();
const app = existingApps.length === 0 ? initializeApp(firebaseConfig) : getApp();

// Export individual Firebase services — import these where you need them
// initializeAuth with AsyncStorage persistence is required in React Native —
// the default getAuth uses browser localStorage which doesn't exist in RN.
// On hot reload existingApps.length > 0, so we skip initializeAuth (already done).
export const auth =
  existingApps.length === 0
    ? initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      })
    : getAuth(app);
// Firestore with explicit memory cache for React Native.
// The Firebase JS SDK's persistentLocalCache (both single- and multi-tab)
// requires IndexedDB + LocalStorage, which are browser-only APIs not available
// in React Native. The SDK detects this and falls back to memory cache anyway,
// but only after a 15–40s delay. Using memoryLocalCache() skips that delay:
// Firestore reads go straight to the network without attempting IndexedDB.
// The correct long-term fix is to migrate to @react-native-firebase/firestore
// which provides native SQLite-backed persistence, but that's a larger migration.
// On hot reload existingApps.length > 0, so we fall back to getFirestore()
// (initializeFirestore can only be called once per app instance).
export const db =
  existingApps.length === 0
    ? initializeFirestore(app, {
        // LRU instead of the default eager GC: documents stay in memory after
        // a screen closes, so re-opening a chat or the flash sheet resumes
        // the listener and downloads only what changed, not every document
        // again. 40 MB is a ceiling, not an allocation.
        localCache: memoryLocalCache({
          garbageCollector: memoryLruGarbageCollector({ cacheSizeBytes: 40 * 1024 * 1024 }),
        }),
      })
    : getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

// ─── Firebase Emulator ────────────────────────────────────────────────────────
//
// When EXPO_PUBLIC_USE_EMULATOR=true the app connects to the local Firebase
// Emulator Suite instead of the cloud backend.  This eliminates network
// latency (35-50 s → <5 ms per Firestore read) making E2E Maestro tests
// deterministic.
//
// Android caveat: the Android emulator reaches the host machine via 10.0.2.2,
// not localhost.  The host machine itself uses 127.0.0.1 to reach the emulator
// ports — the asymmetry only matters here in the React Native bundle.
//
// Guard: only call connect* on the very first initialization (existingApps.length
// === 0) to avoid "already connected" errors on Metro hot reloads.
//
if (existingApps.length === 0 && process.env.EXPO_PUBLIC_USE_EMULATOR === "true") {
  // Android emulator reaches the host via 10.0.2.2; iOS simulator and web use localhost.
  const emulatorHost = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
  connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, 8080);
  connectStorageEmulator(storage, emulatorHost, 9199);
  connectFunctionsEmulator(functions, emulatorHost, 5001);
}

// ─── Firebase App Check ───────────────────────────────────────────────────────
//
// App Check ensures only the legitimate app binary can talk to Firebase services.
// Requests without a valid token are rejected before hitting Firestore / Storage /
// Functions, protecting against scripts that extract the config from the APK.
//
// Implementation: @react-native-firebase/app-check bridges the platform-native
// attestation APIs (DeviceCheck/AppAttest on iOS, Play Integrity on Android)
// into the Firebase JS SDK via a CustomProvider.
//
// Prerequisites (EAS Build only — does NOT work with Expo Go):
//   1. Download GoogleService-Info.plist from Firebase console → Project settings
//      → iOS apps and place it at the project root.
//   2. Download google-services.json from Firebase console → Android apps and
//      place it at the project root.
//   3. In Firebase console → App Check, register each app (iOS + Android) and
//      enable DeviceCheck (iOS) / Play Integrity (Android).
//   4. After verifying the integration works, enable enforcement in Firebase
//      console → App Check → each service (Firestore, Storage, Functions).
//   5. In functions/src/index.ts, add `enforceAppCheck: true` on placesProxy.
//
// Development / Expo Go:
//   Set EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN in .env.local and register
//   the debug token in Firebase console → App Check → Apps → Debug tokens.
//
// Skip App Check entirely when running against the local emulator — it is not
// supported in emulator mode and the emulator does not enforce it.
if (existingApps.length === 0 && process.env.EXPO_PUBLIC_USE_EMULATOR !== "true") {
  if (__DEV__) {
    const debugToken = process.env.EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN;
    if (debugToken) {
      (globalThis as any).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    }
  }

  // Lazily load the native App Check module — unavailable in Expo Go.
  // In Expo Go __DEV__ is always true so getToken() returns early before
  // the module is needed, but we guard with try/require anyway.
  try {
    rnfbAppCheck = require("@react-native-firebase/app-check").default;
  } catch {
    console.warn("[AppCheck] @react-native-firebase/app-check unavailable (Expo Go). App Check disabled.");
  }

  // The native module must be told which attestation provider to use before
  // it can hand out tokens; without this it falls back to its defaults
  // (DeviceCheck only on iOS).
  let nativeReady: Promise<void> | null = null;
  const ensureNativeAppCheck = () => {
    if (!nativeReady) {
      nativeReady = (async () => {
        const instance = rnfbAppCheck!();
        const provider = instance.newReactNativeFirebaseAppCheckProvider();
        provider.configure({
          android: { provider: "playIntegrity" },
          apple: { provider: "appAttestWithDeviceCheckFallback" },
        });
        await instance.initializeAppCheck({ provider, isTokenAutoRefreshEnabled: true });
      })().catch((err) => {
        nativeReady = null; // try again on the next token request
        throw err;
      });
    }
    return nativeReady;
  };

  initializeAppCheck(app, {
    provider: new CustomProvider({
      getToken: async () => {
        if (__DEV__) {
          // In development / Expo Go, return a no-op token.
          return { token: "", expireTimeMillis: Date.now() + 3_600_000 };
        }
        // Production: obtain a native attestation token via @react-native-firebase/app-check.
        // This uses App Attest (iOS, DeviceCheck fallback) or Play Integrity (Android),
        // which cannot be spoofed from outside the real app binary.
        await ensureNativeAppCheck();
        const result = await rnfbAppCheck!().getToken(false) as { token: string; expireTimeMillis: number };
        return { token: result.token, expireTimeMillis: result.expireTimeMillis };
      },
    }),
    isTokenAutoRefreshEnabled: true,
  });
}

export default app;
