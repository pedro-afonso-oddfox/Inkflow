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
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";
import { initializeAuth, getAuth, getReactNativePersistence } from "@firebase/auth";
import { initializeAppCheck, CustomProvider } from "firebase/app-check";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
// Firestore with offline persistence.
// On first init, use initializeFirestore with a persistent local cache so the
// app works on poor/no connectivity — cached reads are free and instant.
// On hot reload existingApps.length > 0, so we fall back to getFirestore()
// (initializeFirestore can only be called once per app instance).
export const db =
  existingApps.length === 0
    ? initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      })
    : getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

// ─── Firebase App Check ───────────────────────────────────────────────────────
//
// App Check ensures only the legitimate app binary can talk to Firebase services.
// Requests without a valid token are rejected before hitting Firestore / Storage /
// Functions, protecting against scripts that extract the config from the APK.
//
// CURRENT STATUS — partial:
//   • In development (__DEV__): uses a debug token so you can test enforcement
//     locally. Add the token to Firebase console → App Check → Apps → Debug tokens.
//     Set EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN in .env.local.
//
//   • In production (Expo managed workflow + Firebase JS SDK): the Firebase JS SDK
//     does NOT support native device attestation (DeviceCheck / Play Integrity)
//     without a native module bridge. The CustomProvider below is a placeholder.
//
// TO ENABLE FULL NATIVE ATTESTATION (do this before public launch):
//   Option A — EAS Build + expo-community-firebase:
//     1. npx expo install @react-native-firebase/app @react-native-firebase/app-check
//     2. Add the Expo plugin in app.json and configure GoogleService-Info.plist /
//        google-services.json
//     3. Enable Play Integrity (Android) and DeviceCheck/AppAttest (iOS) in the
//        Firebase console → App Check
//     4. Remove the CustomProvider below and use the native SDK initializer instead.
//
//   Option B — keep the JS SDK, add a native bridge:
//     Implement a React Native native module that calls the platform attestation API
//     and returns a token, then wire it into the CustomProvider's getToken().
//
// Once either option is live:
//   1. In Firebase console → App Check → Enable enforcement for Firestore, Storage,
//      and Functions (each individually).
//   2. In functions/src/index.ts, uncomment `enforceAppCheck: true` on placesProxy.
//
if (existingApps.length === 0) {
  if (__DEV__) {
    // Development: debug token lets you test App Check enforcement locally.
    // Register this token in Firebase console → App Check → Apps → <your app> → Debug tokens.
    const debugToken = process.env.EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN;
    if (debugToken) {
      // globalThis is required by the Firebase debug provider
      (globalThis as any).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    }
  }

  initializeAppCheck(app, {
    // CustomProvider is a placeholder until native attestation is wired up.
    // It returns an empty token so App Check is initialized (the SDK sends the header)
    // but enforcement MUST remain off in Firebase console until a real provider is set up.
    provider: new CustomProvider({
      getToken: async () => ({
        token: "",            // replace with native attestation token
        expireTimeMillis: Date.now() + 3_600_000,
      }),
    }),
    isTokenAutoRefreshEnabled: true,
  });
}

export default app;
