/**
 * useGoogleCalendar HOOK
 *
 * 📚 LESSON: OAuth 2.0 is the standard protocol for letting users grant
 * your app access to third-party services (like Google Calendar) WITHOUT
 * sharing their password with you.
 *
 * The flow works like this:
 * 1. Your app opens a browser window pointing to Google's login page
 * 2. The user logs in and approves the "calendar" permission
 * 3. Google redirects back to your app with an authorization CODE
 * 4. Your app exchanges the code for an ACCESS TOKEN
 * 5. You use the access token to make Google Calendar API calls
 *
 * expo-auth-session handles steps 1–4 automatically.
 *
 * IMPORTANT: For production you'd exchange the auth code server-side
 * (via a Cloud Function) to get refresh tokens safely. The approach here
 * is fine for development and demos.
 *
 * To use this in production:
 * 1. Create a project in Google Cloud Console
 * 2. Enable the Google Calendar API
 * 3. Create OAuth 2.0 Client IDs (iOS + Android)
 * 4. Add your client IDs to app.json / env vars
 */

import { useState } from "react";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { Alert } from "react-native";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateArtistProfile } from "@services/firebase/firestore";

// Required for expo-auth-session on web and Android
WebBrowser.maybeCompleteAuthSession();

// Google OAuth endpoints
const DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};

// Scopes we need: read/write calendar events
const SCOPES = [
  "openid",
  "profile",
  "email",
  "https://www.googleapis.com/auth/calendar",
];

/**
 * Replace these with your actual Google OAuth client IDs from Google Cloud Console.
 * In production, store these in environment variables, not hardcoded.
 */
const GOOGLE_CLIENT_ID_IOS = "YOUR_IOS_CLIENT_ID.apps.googleusercontent.com";
const GOOGLE_CLIENT_ID_ANDROID = "YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com";

export function useGoogleCalendar() {
  const artist = useAuthStore(selectArtistProfile);
  const { user, setUser } = useAuthStore();
  const [isSyncing, setIsSyncing] = useState(false);

  // Expo Auth Session creates a redirect URL that matches what you register
  // in the Google Cloud Console (e.g., inkflow://auth)
  const redirectUri = AuthSession.makeRedirectUri({ scheme: "inkflow", path: "auth" });

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID_IOS, // use platform-specific ID in production
      scopes: SCOPES,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      // PKCE (Proof Key for Code Exchange) — extra security layer for mobile OAuth
      usePKCE: true,
    },
    DISCOVERY
  );

  /**
   * Start the Google OAuth flow.
   * After the user approves, the `response` state updates and we save
   * the access token to Firestore.
   */
  const connectGoogleCalendar = async () => {
    if (!artist) return;

    try {
      const result = await promptAsync();

      if (result.type === "success") {
        // Exchange the authorization code for tokens
        const { code } = result.params;

        const tokenResponse = await AuthSession.exchangeCodeAsync(
          {
            clientId: GOOGLE_CLIENT_ID_IOS,
            code,
            redirectUri,
            extraParams: request?.codeVerifier
              ? { code_verifier: request.codeVerifier }
              : undefined,
          },
          DISCOVERY
        );

        // Save the calendar ID placeholder to Firestore
        // In production: send tokenResponse.accessToken + refreshToken to your backend
        // and store the calendar sync state server-side
        await updateArtistProfile(artist.id, {
          integrations: {
            ...artist.integrations,
            googleCalendar: {
              connected: true,
              calendarId: null,
              refreshToken: tokenResponse.refreshToken ?? null,
              accessToken: tokenResponse.accessToken,
              connectedAt: new Date(),
            },
          },
        });

        if (user && user.role === "artist") {
          setUser({
            ...user,
            integrations: {
              ...artist.integrations,
              googleCalendar: {
                connected: true,
                calendarId: null,
                refreshToken: null,
                accessToken: tokenResponse.accessToken,
                connectedAt: new Date(),
              },
            },
          } as typeof user);
        }

        Alert.alert(
          "Google Calendar Connected! 🗓️",
          "Your slots will now sync automatically with Google Calendar."
        );
      } else if (result.type === "cancel") {
        // User cancelled — no action needed
      } else {
        Alert.alert("Connection failed", "Could not connect Google Calendar. Please try again.");
      }
    } catch (err: any) {
      Alert.alert("Error", err.message ?? "Failed to connect Google Calendar");
    }
  };

  /**
   * Disconnect Google Calendar — removes the stored tokens.
   */
  const disconnectGoogleCalendar = async () => {
    if (!artist) return;

    await updateArtistProfile(artist.id, {
      integrations: {
        ...artist.integrations,
        googleCalendar: {
          connected: false,
          calendarId: null,
          refreshToken: null,
          accessToken: null,
          connectedAt: null,
        },
      },
    });

    if (user && user.role === "artist") {
      setUser({
        ...user,
        integrations: {
          ...artist.integrations,
          googleCalendar: {
            connected: false,
            calendarId: null,
            refreshToken: null,
            accessToken: null,
            connectedAt: null,
          },
        },
      } as typeof user);
    }
  };

  /**
   * Create a Google Calendar event for a confirmed slot.
   *
   * 📚 LESSON: After getting the access token, you call the Google Calendar
   * REST API directly. The event object follows the Google Calendar API spec:
   * https://developers.google.com/calendar/api/v3/reference/events/insert
   *
   * In production, this should run in a Cloud Function triggered by a
   * Firestore write (when a slot is confirmed) — not from the client —
   * because the access token is sensitive and could expire.
   */
  const createCalendarEvent = async (opts: {
    title: string;
    startTime: Date;
    endTime: Date;
    location?: string;
    description?: string;
  }): Promise<string | null> => {
    const accessToken = artist?.integrations?.googleCalendar?.accessToken ?? null;
    if (!accessToken) return null;

    setIsSyncing(true);
    try {
      const event = {
        summary: opts.title,
        location: opts.location,
        description: opts.description,
        start: {
          dateTime: opts.startTime.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: opts.endTime.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        reminders: {
          useDefault: false,
          overrides: [
            { method: "popup", minutes: 60 },
            { method: "email", minutes: 1440 }, // 24h before
          ],
        },
      };

      const res = await fetch(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(event),
        }
      );

      if (!res.ok) throw new Error(`Google Calendar API error: ${res.status}`);
      const data = await res.json();
      return data.id as string; // Google Calendar event ID
    } catch (err: any) {
      console.error("[GoogleCalendar] Failed to create event:", err.message);
      return null;
    } finally {
      setIsSyncing(false);
    }
  };

  const isConnected = !!artist?.integrations?.googleCalendar?.connected;

  return {
    isConnected,
    isSyncing,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    createCalendarEvent,
    request,
  };
}
