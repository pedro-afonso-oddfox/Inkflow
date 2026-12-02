/**
 * APP LIFECYCLE: data and battery savers
 *
 * 1. Firestore keeps a socket open for every live listener (chat, flash
 *    sheet, healing diary…). On a phone that keeps the radio awake even when
 *    the app is in the background and nobody is looking. We close the
 *    connection a short while after the app goes to the background and open
 *    it again on return. Listeners stay attached and resume with only the
 *    changes (resume tokens), so nothing has to be reloaded from scratch.
 *    Push notifications still arrive, because they come through FCM/APNs.
 *
 * 2. TanStack Query does not know about React Native's app state or network
 *    by itself. We tell it, so queries pause when offline (no failed
 *    requests and retries burning battery) and refetch-on-reconnect works.
 */
import { AppState, type AppStateStatus } from "react-native";
import { disableNetwork, enableNetwork } from "firebase/firestore";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { db } from "@services/firebase/config";

/** How long the app may sit in the background before Firestore disconnects. */
export const BACKGROUND_DISCONNECT_MS = 30_000;

let backgroundTimer: ReturnType<typeof setTimeout> | null = null;
let firestoreOffline = false;

function onAppStateChange(state: AppStateStatus) {
  focusManager.setFocused(state === "active");

  if (state === "active") {
    if (backgroundTimer) {
      clearTimeout(backgroundTimer);
      backgroundTimer = null;
    }
    if (firestoreOffline) {
      firestoreOffline = false;
      enableNetwork(db).catch(() => {});
    }
    return;
  }

  // "background" (and "inactive" on iOS, e.g. control centre pulled down).
  // A short grace period lets an in-flight send or upload finish and avoids
  // reconnect churn when the user only glances at another app.
  if (state === "background" && !backgroundTimer && !firestoreOffline) {
    backgroundTimer = setTimeout(() => {
      backgroundTimer = null;
      firestoreOffline = true;
      disableNetwork(db).catch(() => {
        firestoreOffline = false;
      });
    }, BACKGROUND_DISCONNECT_MS);
  }
}

/**
 * Call once at startup. Returns a cleanup function (used by tests and hot
 * reload).
 */
export function startAppLifecycle(): () => void {
  const sub = AppState.addEventListener("change", onAppStateChange);
  return () => {
    sub.remove();
    if (backgroundTimer) clearTimeout(backgroundTimer);
    backgroundTimer = null;
  };
}

/** Feed the device's connectivity into TanStack Query. */
export function setQueryOnline(online: boolean) {
  onlineManager.setOnline(online);
}
