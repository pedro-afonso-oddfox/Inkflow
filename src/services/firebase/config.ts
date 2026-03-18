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

export default app;
