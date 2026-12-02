/**
 * SENTRY CRASH REPORTING
 *
 * Sentry captures unhandled errors and sends them to your Sentry dashboard
 * so you know about production crashes without users having to report them.
 *
 * TO SET UP:
 * 1. Create a project at https://sentry.io
 * 2. Copy the DSN from Settings → Projects → <your project> → Client Keys
 * 3. Add to .env.local:
 *      EXPO_PUBLIC_SENTRY_DSN=https://xxxxx@o0.ingest.sentry.io/0
 * 4. Add the Sentry Expo plugin in app.json (optional — enables source maps):
 *      "plugins": [["@sentry/react-native/expo", { "organization": "...", "project": "..." }]]
 *
 * In development (__DEV__): errors are logged to the console only — we don't
 * want dev noise polluting the production dashboard.
 */

import * as Sentry from "@sentry/react-native";

export function initSentry() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

  if (!dsn) {
    // No DSN configured — skip silently in dev, warn in production
    if (!__DEV__) {
      console.warn("[Sentry] EXPO_PUBLIC_SENTRY_DSN not set — crash reporting disabled");
    }
    return;
  }

  Sentry.init({
    dsn,
    // Send events only in production — avoid polluting the dashboard with dev noise
    enabled: !__DEV__,
    // Sample 100% of errors but only 5% of performance traces: each trace is
    // an extra upload from the user's phone, and 5% is plenty to spot slow
    // screens. Raise it temporarily when investigating something.
    tracesSampleRate: 0.05,
    // Tag every event with the app environment
    environment: __DEV__ ? "development" : "production",
    // Attach breadcrumbs (navigation, console, HTTP) for better context
    attachStacktrace: true,
  });
}

/**
 * Manually capture an error that you've already handled (e.g., caught in a try/catch)
 * but want to track in Sentry for monitoring.
 */
export function captureError(error: unknown, context?: Record<string, unknown>) {
  if (__DEV__) {
    console.error("[captureError]", error, context);
    return;
  }
  Sentry.withScope((scope) => {
    if (context) scope.setExtras(context);
    Sentry.captureException(error);
  });
}
