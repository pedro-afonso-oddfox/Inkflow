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

type NotificationListener = ReturnType<typeof Notifications.addNotificationReceivedListener> | null;
type ResponseListener = ReturnType<typeof Notifications.addNotificationResponseReceivedListener> | null;

export function useNotifications() {
  const { user, isAuthenticated } = useAuthStore();
  const notificationListener = useRef<NotificationListener>(null);
  const responseListener = useRef<ResponseListener>(null);

  // Register and save token when the user is authenticated
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    (async () => {
      const token = await registerForPushNotifications();
      if (!token) return;

      // Save token to Firestore — the server reads fcmTokens[] to send pushes
      // We only need to update if it's not already saved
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

  // Listen for notifications received while app is foregrounded
  useEffect(() => {
    // Skip if notifications not available (Expo Go)
    if (!Notifications) return;

    notificationListener.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        // The notification handler (set in notifications.ts) already shows the alert.
        // Here you could update a badge count in state, etc.
        console.log("[Push] Received in foreground:", notification.request.content.title);
      }
    );

    // Listen for the user TAPPING a notification
    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as Record<string, string>;

        // Navigate based on notification type
        switch (data?.type) {
          case "new_booking_request":
            router.push("/(artist)/slots");
            break;
          case "booking_confirmed":
            router.push("/(client)/appointments");
            break;
          case "new_message":
            if (data.conversationId) {
              router.push(`/(artist)/inbox/${data.conversationId}` as any);
            }
            break;
          case "session_reminder":
            router.push("/(client)/appointments");
            break;
          default:
            break;
        }
      }
    );

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);
}
