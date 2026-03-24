/**
 * useNotifications HOOK
 *
 * 📚 LESSON: This hook does three things:
 *
 * 1. On mount — registers for push notifications and saves the token
 *    to Firestore so the server can send push messages to this device.
 *
 * 2. Listens for incoming notifications while the app is open —
 *    the `notificationListener` fires when a push arrives in foreground.
 *
 * 3. Listens for notification taps — the `responseListener` fires when
 *    the user taps a notification (from background or killed state).
 *    We use this to navigate to the relevant screen.
 *
 * Place `useNotifications()` in the root layout so it runs once for the
 * entire session.
 *
 * NOTE: Push notifications are not available in Expo Go (SDK 53+).
 * This hook gracefully disables in Expo Go environments.
 */

import { useEffect, useRef } from "react";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useAuthStore } from "@stores/authStore";
import {
  registerForPushNotifications,
} from "@services/notifications";
import { updateArtistProfile, updateClientProfile } from "@services/firebase/firestore";
import { UserRole } from "@/types/models";

// Conditionally load expo-notifications (only in development builds, not Expo Go)
let Notifications: typeof import("expo-notifications") | null = null;
if (Constants.expoConfig?.extra?.eas?.projectId) {
  try {
    Notifications = require("expo-notifications");
  } catch (e) {
    console.warn("[useNotifications] Failed to load expo-notifications");
  }
}

type _Notifs = NonNullable<typeof Notifications>;
type NotificationListener = ReturnType<_Notifs["addNotificationReceivedListener"]> | null;
type ResponseListener = ReturnType<_Notifs["addNotificationResponseReceivedListener"]> | null;

function handleNotificationNavigation(data: Record<string, string>, role?: string) {
  switch (data?.type) {
    case "new_booking_request":
      router.push("/(artist)/slots");
      break;
    case "booking_confirmed":
      router.push("/(client)/appointments");
      break;
    case "new_message":
      if (data.conversationId) {
        // Route to the correct inbox based on role
        if (role === UserRole.ARTIST) {
          router.push(`/(artist)/inbox/${data.conversationId}` as any);
        } else {
          router.push("/(client)/appointments");
        }
      }
      break;
    case "session_reminder":
      router.push("/(client)/appointments");
      break;
    default:
      break;
  }
}

export function useNotifications() {
  const { user, isAuthenticated } = useAuthStore();
  const notificationListener = useRef<NotificationListener>(null);
  const responseListener = useRef<ResponseListener>(null);
  // Track whether we've already consumed the cold-start notification
  const coldStartHandled = useRef(false);

  // Register and save token when the user is authenticated
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    (async () => {
      const token = await registerForPushNotifications();
      if (!token) return;

      const alreadySaved = user.fcmTokens?.includes(token);
      if (!alreadySaved) {
        const tokens = [...(user.fcmTokens ?? []), token];
        if (user.role === UserRole.ARTIST) {
          await updateArtistProfile(user.id, { fcmTokens: tokens });
        } else {
          await updateClientProfile(user.id, { fcmTokens: tokens });
        }
      }
    })();
  }, [isAuthenticated, user?.id]);

  // Cold-start: handle the notification that launched the app from a killed state.
  // We wait until the user is authenticated so navigation targets are accessible.
  useEffect(() => {
    if (!isAuthenticated || !user || coldStartHandled.current) return;
    if (!Notifications) return;

    coldStartHandled.current = true;
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      const data = response.notification.request.content.data as Record<string, string>;
      handleNotificationNavigation(data, user.role);
    });
  }, [isAuthenticated, user]);

  // Listen for notifications received while app is foregrounded
  useEffect(() => {
    if (!Notifications) return;

    notificationListener.current = Notifications.addNotificationReceivedListener(
      (_notification) => {
        // Foreground handler in notifications.ts already shows the alert.
        // Badge counts or in-app toasts could be triggered here.
      }
    );

    // Listen for taps when the app is backgrounded (not killed)
    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as Record<string, string>;
        handleNotificationNavigation(data, user?.role);
      }
    );

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);
}
