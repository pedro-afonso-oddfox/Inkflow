/**
 * PUSH NOTIFICATION SERVICE
 *
 * 📚 LESSON: Push notifications on mobile work in two layers:
 *
 * Layer 1 — Expo Push Service
 *   Expo provides a unified push notification API that works on both
 *   iOS (APNs) and Android (FCM) without needing separate certificates.
 *   We call `getExpoPushTokenAsync()` to get a token that looks like:
 *   `ExponentPushToken[xxxxxx]`
 *
 * Layer 2 — Firebase Cloud Messaging (FCM)
 *   FCM is Google's push infrastructure. Expo uses it under the hood on
 *   Android. We save the Expo push token in the user's Firestore document
 *   so Cloud Functions can send notifications to specific users.
 *
 * Flow:
 * 1. App starts → request permission
 * 2. Get Expo push token
 * 3. Save token to Firestore under user.fcmTokens[]
 * 4. When a booking event happens (server-side Cloud Function), the
 *    Cloud Function reads the token and calls the Expo Push API
 *
 * Local notifications: We also show local notifications (no server needed)
 * for things like "Your session starts in 1 hour" — these are scheduled
 * on-device.
 *
 * NOTE: Expo Go on SDK 53+ does not support push notifications.
 * Use a development build for full notification support.
 */

import { Platform } from "react-native";
import Constants from "expo-constants";

// Gracefully handle missing notifications in Expo Go
// Only load expo-notifications in development builds (not Expo Go)
let Notifications: typeof import("expo-notifications") | null = null;

if (Constants.expoConfig?.extra?.eas?.projectId) {
  // We have EAS config — this is a development build, not Expo Go
  try {
    Notifications = require("expo-notifications");
  } catch (e) {
    console.warn("[Notifications] Failed to load expo-notifications:", (e as Error).message);
  }
} else {
  // Expo Go environment detected (SDK 53+ doesn't support push notifications)
  console.warn("[Notifications] Expo Go detected — push notifications disabled. Use a development build for full support.");
}

// SchedulableTriggerInputTypes is read from the conditionally-loaded module
// so this file has zero top-level imports from expo-notifications.

// Configure how notifications appear when the app is in the foreground
if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Request notification permission and return the Expo push token.
 * Returns null if permission is denied, running in Expo Go, or notifications unavailable.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Notifications) {
    console.warn("[Notifications] expo-notifications unavailable (Expo Go SDK 53+). Use a development build for push notifications.");
    return null;
  }

  // Simulator / Expo Go without EAS config can't get real tokens
  if (!Constants.expoConfig?.extra?.eas?.projectId) {
    console.warn("[Notifications] No EAS project ID — skipping token registration");
    return null;
  }

  // Skip push notification registration during E2E tests (emulator mode)
  // Requesting permissions shows a system dialog that steals window focus from Detox.
  if (process.env.EXPO_PUBLIC_USE_EMULATOR === "true") {
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    console.warn("[Notifications] Permission denied");
    return null;
  }

  // Android requires a notification channel
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "InkFlow",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#E8553F",
    });
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId: Constants.expoConfig.extra.eas.projectId,
    });
    return token;
  } catch (err) {
    console.error("[Notifications] Failed to get push token:", err);
    return null;
  }
}

/**
 * Schedule a local notification — shown on-device at a future time.
 * Used for reminders like "Session starts in 1 hour".
 *
 * Returns the notification identifier (use to cancel it later).
 * Returns empty string if notifications unavailable or trigger time is in the past.
 */
export async function scheduleSessionReminder(
  sessionDate: Date,
  artistName: string,
  reminderMinutesBefore = 60
): Promise<string> {
  if (!Notifications) {
    console.warn("[Notifications] Notifications unavailable — reminder not scheduled");
    return "";
  }

  const triggerDate = new Date(sessionDate.getTime() - reminderMinutesBefore * 60 * 1000);

  // Don't schedule if the trigger time is already in the past
  if (triggerDate <= new Date()) {
    return "";
  }

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Tattoo Session Reminder",
      body: `Your session with ${artistName} starts in ${reminderMinutesBefore} minutes`,
      data: { type: "session_reminder" },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerDate },
  });

  return id;
}

/**
 * Cancel a previously scheduled local notification.
 * Call this if an appointment is cancelled.
 */
export async function cancelScheduledNotification(notificationId: string): Promise<void> {
  if (!notificationId || !Notifications) return;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

/**
 * Show an immediate local notification (e.g., "New booking request!").
 * Useful as a fallback when the app is in the foreground and a Firestore
 * real-time listener fires.
 */
export async function showLocalNotification(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  if (!Notifications) {
    console.warn("[Notifications] Notifications unavailable");
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data },
    trigger: null, // null = show immediately
  });
}
