/**
 * ROOT LAYOUT
 *
 * 📚 LESSON: In Expo Router, _layout.tsx is a special file that wraps all
 * screens in its directory. The root _layout.tsx (this file) wraps the ENTIRE app.
 *
 * This is where we set up all our global "providers":
 * - QueryClientProvider → makes TanStack Query available everywhere
 * - GestureHandlerRootView → required by react-native-gesture-handler
 * - Auth observer → watches Firebase auth state and updates our Zustand store
 *
 * The auth guard logic here decides where to redirect the user based on:
 * 1. Not authenticated → (auth)/welcome
 * 2. Authenticated as artist → (artist)/dashboard
 * 3. Authenticated as client → (client)/appointments
 *
 * 📖 Think of this file as the "traffic cop" of the app.
 */

import React, { useEffect, Component, ReactNode } from "react";
import { View, ActivityIndicator, StatusBar, Text, TouchableOpacity, AppState, LogBox } from "react-native";

// Suppress all LogBox warnings so the "Open debugger" toast doesn't cover the UI during E2E tests
LogBox.ignoreAllLogs();
import { Stack, router, useSegments, useRootNavigationState } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { getNetworkStateAsync, addNetworkStateListener } from "expo-network";

import * as Sentry from "@sentry/react-native";
import { useFonts } from "expo-font";
import {
  BigShouldersStencilDisplay_700Bold,
  BigShouldersStencilDisplay_900Black,
} from "@expo-google-fonts/big-shoulders-stencil-display";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { queryClient } from "@config/queryClient";
import { initSentry } from "@config/sentry";
import i18n from "@config/i18n"; // Initialize i18n before any component renders
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@stores/authStore";
import { useUIStore } from "@stores/uiStore";
import { subscribeToAuthChanges, fetchUserProfile, getUserRoles } from "@services/firebase/auth";
import { auth } from "@services/firebase/config";
import { startAppLifecycle, setQueryOnline } from "@services/appLifecycle";
import { useNotifications } from "@hooks/useNotifications";
import { UserRole } from "@/types/models";

// Initialise crash reporting as early as possible
initSentry();

// ─── Error Boundary ────────────────────────────────────────────────────────────

/**
 * Catches unhandled render errors so the app shows a recoverable screen
 * instead of crashing to a blank white/black display.
 * Class component required — hooks cannot catch render errors.
 */
class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    Sentry.captureException(error, { extra: { componentStack: info.componentStack } });
  }

  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, backgroundColor: "#121110", alignItems: "center", justifyContent: "center", padding: 32 }}>
          <Text style={{ fontSize: 40, marginBottom: 16 }}>⚠️</Text>
          <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "700", marginBottom: 8, textAlign: "center" }}>
            {i18n.t("common.error")}
          </Text>
          <Text style={{ color: "#A39C90", fontSize: 14, textAlign: "center", marginBottom: 32 }}>
            {i18n.t("rootLayout.errorBody")}
          </Text>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => this.setState({ error: null })}
            style={{ backgroundColor: "#C8402B", borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 }}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>{i18n.t("common.retry")}</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

// ─── Offline Banner ────────────────────────────────────────────────────────────

function OfflineBanner() {
  const { t } = useTranslation();
  const isOffline = useUIStore((s) => s.isOffline);
  if (!isOffline) return null;
  return (
    <View
      testID="offline-banner"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={t("common.offline")}
      style={{ backgroundColor: "#7f1d1d", paddingVertical: 8, alignItems: "center" }}
    >
      <Text style={{ color: "#fca5a5", fontSize: 12, fontWeight: "600" }}>
        {t("common.offline")}
      </Text>
    </View>
  );
}

// ─── Network Monitor ───────────────────────────────────────────────────────────

/**
 * Monitors network reachability in real-time using expo-network's native listener.
 * Also performs an immediate check on mount and re-checks when the app comes to
 * foreground (covers cases where the listener fires before the system settles).
 *
 * Updates the uiStore so any screen can react to connectivity changes.
 */
function useNetworkMonitor() {
  const setOffline = useUIStore((s) => s.setOffline);

  useEffect(() => {
    let mounted = true;

    async function check() {
      try {
        const state = await getNetworkStateAsync();
        if (mounted) {
          setOffline(state.isInternetReachable === false);
          setQueryOnline(state.isInternetReachable !== false);
        }
      } catch {
        // Non-fatal — leave current state unchanged
      }
    }

    // Immediate check on mount
    check();

    // Real-time listener — fires whenever connectivity changes without needing
    // to poll or wait for AppState transitions
    const netSub = addNetworkStateListener((event) => {
      if (mounted) {
        setOffline(event.isInternetReachable === false);
        setQueryOnline(event.isInternetReachable !== false);
      }
    });

    // Foreground check as a safety net (handles race between app resume and listener)
    const appSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") check();
    });

    return () => {
      mounted = false;
      netSub.remove();
      appSub.remove();
    };
  }, [setOffline]);
}

// ─── Token Refresh on Foreground ───────────────────────────────────────────────

const TOKEN_MAX_AGE_MS = 30 * 60 * 1000;

/**
 * Refreshes the Firebase ID token when the app comes to foreground with a
 * token older than 30 min. This keeps custom claims (isArtist / isClient)
 * fresh for Firestore security rules without a network call on every switch.
 */
function useTokenRefresh() {
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      const user = auth.currentUser;
      if (!user) return;
      // Only force a refresh when the token is getting old. Forcing it on
      // every app switch cost a network round trip each time for no gain.
      user
        .getIdTokenResult()
        .then((res) => {
          const ageMs = Date.now() - new Date(res.issuedAtTime).getTime();
          if (ageMs > TOKEN_MAX_AGE_MS) return user.getIdToken(true);
        })
        .catch(() => {
          // Ignore — user may have been signed out
        });
    });
    return () => sub.remove();
  }, []);
}

// ─── Auth Guard ────────────────────────────────────────────────────────────────

/**
 * This hook runs on every navigation and enforces our auth rules.
 *
 * 📖 `useSegments()` returns the current URL segments, e.g.:
 *   /  → []
 *   /(auth)/login → ["(auth)", "login"]
 *   /(artist)/dashboard → ["(artist)", "dashboard"]
 *
 * We check the first segment to determine which "space" the user is in.
 */
function useAuthGuard() {
  const { isAuthenticated, isLoading, user } = useAuthStore();
  const segments = useSegments();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (!navigationState?.key) return; // Navigator not mounted yet
    if (isLoading) return; // Don't redirect while we're still checking auth

    const inAuthGroup = segments[0] === "(auth)";
    const inPublicGroup = segments[0] === "(public)";
    const inArtistGroup = segments[0] === "(artist)";
    const inClientGroup = segments[0] === "(client)";

    if (!isAuthenticated) {
      // Not logged in → send to welcome screen (unless already in auth or public)
      if (!inAuthGroup && !inPublicGroup) {
        router.replace("/(auth)/welcome");
      }
    } else if (isAuthenticated && inAuthGroup) {
      // Logged in but on an auth screen → redirect to correct home
      if (user?.role === UserRole.ARTIST) {
        router.replace("/(artist)/dashboard");
      } else {
        router.replace("/(client)/artists");
      }
    } else if (isAuthenticated && user?.role === UserRole.ARTIST && inClientGroup) {
      // Artist trying to access client area
      router.replace("/(artist)/dashboard");
    } else if (isAuthenticated && user?.role === UserRole.CLIENT && inArtistGroup) {
      // Client trying to access artist area
      router.replace("/(client)/artists");
    }
  }, [isAuthenticated, isLoading, segments, user, navigationState?.key]);
}

// ─── Firebase Auth Observer ────────────────────────────────────────────────────

function AuthObserver({ children }: { children: React.ReactNode }) {
  const { setUser, clearUser, setLoading } = useAuthStore();

  useEffect(() => {
    /**
     * subscribeToAuthChanges fires immediately with the current auth state,
     * then again whenever the user logs in or out.
     *
     * 📖 This is called a "subscription" pattern. The function returns an
     * "unsubscribe" function that we call in the cleanup (return () => unsub()).
     * This prevents memory leaks when the component unmounts.
     */
    const unsubscribe = subscribeToAuthChanges(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Firebase Auth only stores basic info. Fetch the full profile from Firestore.
          // On session restore we don't know which role the user was in, so we
          // pick their only role, or artist first if they have both.
          const roles = await getUserRoles(firebaseUser.uid);
          const role = roles[0]; // artist is always first (see getUserRoles)
          const profile = role ? await fetchUserProfile(firebaseUser.uid, role) : null;
          if (profile) {
            setUser(profile);
          } else {
            // Profile doesn't exist in Firestore — clear auth
            clearUser();
          }
        } catch {
          clearUser();
        }
      } else {
        // No Firebase user → logged out
        clearUser();
      }
    });

    // Cleanup: unsubscribe when the component unmounts
    return () => unsubscribe();
  }, [setUser, clearUser, setLoading]);

  return <>{children}</>;
}

// ─── Loading Screen ────────────────────────────────────────────────────────────

function LoadingScreen() {
  return (
    <View
      style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: "#121110",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 999,
      }}
    >
      <ActivityIndicator color="#F07A66" size="large" />
    </View>
  );
}

// ─── Root Layout Component ─────────────────────────────────────────────────────

export default function RootLayout() {
  const { isLoading } = useAuthStore();
  // Brand fonts: stencil display for titles, Inter for body (see src/theme fonts).
  // If loading fails the app falls back to the system font rather than blocking.
  const [fontsLoaded, fontError] = useFonts({
    BigShouldersStencilDisplay_700Bold,
    BigShouldersStencilDisplay_900Black,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const fontsReady = fontsLoaded || !!fontError;

  useAuthGuard();
  useNotifications();
  useNetworkMonitor();
  useTokenRefresh();
  useEffect(() => startAppLifecycle(), []);

  return (
    <ErrorBoundary>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthObserver>
            <StatusBar barStyle="light-content" backgroundColor="#121110" />
            <OfflineBanner />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(public)" />
              <Stack.Screen name="(artist)" />
              <Stack.Screen name="(client)" />
            </Stack>
            {(isLoading || !fontsReady) && <LoadingScreen />}
          </AuthObserver>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
