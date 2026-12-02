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
    // Attach breadcrumbs (navigation, HTTP) for better context
    attachStacktrace: true,
    // GDPR: never send IP addresses, cookies or user details by default
    sendDefaultPii: false,
    // Session replays would record screens with names, chats and photos
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    beforeBreadcrumb: scrubBreadcrumb,
    beforeSend: (event) => scrubEvent(event),
  });
}

// ─── Privacy scrubbing ────────────────────────────────────────────────────────
// Crash reports go to a third party (Sentry). Strip anything that could
// identify a person or unlock an account before an event leaves the phone.

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const SECRET_RE =
  /(ExponentPushToken\[[^\]]+\]|eyJ[\w-]+\.[\w-]+\.[\w-]+|(?:pi|seti|cs|sk|rk|whsec)_[A-Za-z0-9_]{8,}|ya29\.[\w-]+|Bearer\s+[\w.-]+)/g;

export function scrubText(text: string): string {
  return text.replace(EMAIL_RE, "[email]").replace(SECRET_RE, "[secret]");
}

function stripQuery(url: string): string {
  const i = url.search(/[?#]/);
  return i === -1 ? url : url.slice(0, i);
}

function scrubValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[…]";
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = /token|secret|password|authorization|email|phone/i.test(k) ? "[filtered]" : scrubValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

function scrubBreadcrumb(crumb: Sentry.Breadcrumb): Sentry.Breadcrumb | null {
  // Console output can contain anything (profiles, messages): don't ship it
  if (crumb.category === "console") return null;
  if (crumb.data?.url && typeof crumb.data.url === "string") {
    crumb.data = { ...crumb.data, url: stripQuery(crumb.data.url) };
  }
  if (crumb.message) crumb.message = scrubText(crumb.message);
  return crumb;
}

export function scrubEvent<T extends Sentry.ErrorEvent>(event: T): T {
  // Keep only the anonymous Firebase uid, if one was set
  if (event.user) event.user = event.user.id ? { id: event.user.id } : undefined;
  if (event.request) {
    if (event.request.url) event.request.url = stripQuery(event.request.url);
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.query_string;
    delete event.request.data;
  }
  if (event.message) event.message = scrubText(event.message);
  event.exception?.values?.forEach((ex) => {
    if (ex.value) ex.value = scrubText(ex.value);
  });
  if (event.extra) event.extra = scrubValue(event.extra) as typeof event.extra;
  if (event.contexts) event.contexts = scrubValue(event.contexts) as typeof event.contexts;
  return event;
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
