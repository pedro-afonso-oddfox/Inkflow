"use strict";
/**
 * INKFLOW CLOUD FUNCTIONS
 *
 * These run on Google's servers — they have access to the Firebase Admin SDK
 * which can do things client code cannot (set custom claims, bypass rules, etc.).
 *
 * Custom claims are the scalability fix for Firestore security rules:
 * instead of doing a document read on every `isArtist()` / `isClient()` check,
 * the role is embedded directly in the user's auth token.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.onHealingEntryWritten = exports.onHealingJournalWritten = exports.onUserDeleted = exports.onReviewCreated = exports.stripPublicEmails = exports.onAppointmentCancelled = exports.onTripPublished = exports.claimFlash = exports.stripeConnectReturn = exports.createConnectDashboardLink = exports.refreshConnectStatus = exports.createConnectOnboardingLink = exports.stripeWebhook = exports.createDepositPaymentIntent = exports.onNewBookingRequest = exports.onAppointmentStatusChanged = exports.onNewMessage = exports.onAppointmentConfirmed = exports.disconnectGoogleCalendar = exports.exchangeGoogleCalendarCode = exports.placesProxy = exports.setRoleClaim = void 0;
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const firestore_2 = require("firebase-functions/v2/firestore");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const params_1 = require("firebase-functions/params");
const functionsV1 = require("firebase-functions/v1");
const storage_1 = require("firebase-admin/storage");
const stripe_1 = require("stripe");
(0, app_1.initializeApp)();
// ─── Rate limiting ─────────────────────────────────────────────────────────────
const RATE_LIMITS = {
    placesProxy: { maxCalls: 100, windowMs: 60 * 60 * 1000 }, // 100 calls/user/hour
    setRoleClaim: { maxCalls: 10, windowMs: 60 * 60 * 1000 }, // 10 calls/user/hour
    calendar: { maxCalls: 10, windowMs: 60 * 60 * 1000 },
    payment: { maxCalls: 20, windowMs: 60 * 60 * 1000 },
    claimFlash: { maxCalls: 20, windowMs: 60 * 60 * 1000 },
    connect: { maxCalls: 20, windowMs: 60 * 60 * 1000 },
};
// ─── App Check ────────────────────────────────────────────────────────────────
/**
 * App Check makes callables refuse requests that don't come from the real
 * Inkflow app (scripts, cloned apps). Turn it on only once the App Check
 * console shows the app's requests as verified, by putting
 * ENFORCE_APP_CHECK=true in functions/.env and redeploying.
 */
const ENFORCE_APP_CHECK = process.env.ENFORCE_APP_CHECK === "true";
const callOpts = { enforceAppCheck: ENFORCE_APP_CHECK };
// ─── Roles ────────────────────────────────────────────────────────────────────
/** Artists live in users/{uid} with role "artist". */
async function isArtistAccount(uid) {
    const snap = await (0, firestore_1.getFirestore)().collection("users").doc(uid).get();
    return snap.data()?.role === "artist";
}
/** Clients live in clientProfiles/{uid} (older seed data: users/{uid} with role "client"). */
async function isClientAccount(uid) {
    const db = (0, firestore_1.getFirestore)();
    if ((await db.collection("clientProfiles").doc(uid).get()).exists)
        return true;
    return (await db.collection("users").doc(uid).get()).data()?.role === "client";
}
/** Reads the client's profile from wherever it lives. */
async function getClientProfile(uid) {
    const db = (0, firestore_1.getFirestore)();
    const cp = await db.collection("clientProfiles").doc(uid).get();
    if (cp.exists)
        return cp.data();
    const u = (await db.collection("users").doc(uid).get()).data();
    return u?.role === "client" ? u : undefined;
}
/**
 * Firestore-backed rate limiter.
 *
 * Stores a counter + window-start timestamp in:
 *   _rateLimits/{uid}/functions/{functionName}
 *
 * Uses a Firestore transaction so concurrent calls can't race past the limit.
 * The _rateLimits collection is only readable/writable by the Admin SDK —
 * Firestore client rules deny all access to it.
 */
async function checkRateLimit(uid, fn) {
    const { maxCalls, windowMs } = RATE_LIMITS[fn];
    const ref = (0, firestore_1.getFirestore)()
        .collection("_rateLimits")
        .doc(uid)
        .collection("functions")
        .doc(fn);
    const now = Date.now();
    await (0, firestore_1.getFirestore)().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const data = snap.data() ?? {};
        const windowStart = data.windowStart ?? 0;
        const count = data.count ?? 0;
        if (now - windowStart > windowMs) {
            // New window — reset
            tx.set(ref, { windowStart: now, count: 1 });
        }
        else if (count >= maxCalls) {
            const retryAfterSec = Math.ceil((windowStart + windowMs - now) / 1000);
            throw new https_1.HttpsError("resource-exhausted", `Rate limit exceeded. Try again in ${retryAfterSec}s.`);
        }
        else {
            tx.update(ref, { count: firestore_1.FieldValue.increment(1) });
        }
    });
}
// ─── Secrets ──────────────────────────────────────────────────────────────────
/**
 * Store keys via:
 *   firebase functions:secrets:set GOOGLE_PLACES_API_KEY
 *   firebase functions:secrets:set GOOGLE_CALENDAR_CLIENT_ID
 *   firebase functions:secrets:set GOOGLE_CALENDAR_CLIENT_SECRET
 * For local dev, create functions/.env with the key/value pairs.
 */
const googlePlacesKey = (0, params_1.defineSecret)("GOOGLE_PLACES_API_KEY");
const googleCalendarClientId = (0, params_1.defineSecret)("GOOGLE_CALENDAR_CLIENT_ID");
const googleCalendarSecret = (0, params_1.defineSecret)("GOOGLE_CALENDAR_CLIENT_SECRET");
const stripeSecretKey = (0, params_1.defineSecret)("STRIPE_SECRET_KEY");
const stripeWebhookSecret = (0, params_1.defineSecret)("STRIPE_WEBHOOK_SECRET");
// ─── setRoleClaim ─────────────────────────────────────────────────────────────
/**
 * setRoleClaim — callable from the client after registration.
 *
 * Sets `isArtist: true` or `isClient: true` on the user's auth token.
 * Claims are additive: an artist who also registers as a client will
 * end up with `{ isArtist: true, isClient: true }`.
 *
 * After this returns, the client MUST call `getIdToken(true)` to force-
 * refresh the local token and pick up the new claim immediately.
 */
exports.setRoleClaim = (0, https_1.onCall)(callOpts, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    await checkRateLimit(request.auth.uid, "setRoleClaim");
    const role = request.data?.role;
    if (role !== "artist" && role !== "client") {
        throw new https_1.HttpsError("invalid-argument", 'role must be "artist" or "client".');
    }
    const uid = request.auth.uid;
    const claimKey = role === "artist" ? "isArtist" : "isClient";
    // The claim must match a profile the user actually has. Before, anyone
    // could call this and give themselves the artist claim.
    const hasProfile = role === "artist" ? await isArtistAccount(uid) : await isClientAccount(uid);
    if (!hasProfile) {
        throw new https_1.HttpsError("failed-precondition", `No ${role} profile for this account.`);
    }
    // Fetch existing claims so we don't overwrite the other role
    const user = await (0, auth_1.getAuth)().getUser(uid);
    const existing = (user.customClaims ?? {});
    // No-op if already set
    if (existing[claimKey] === true) {
        return { success: true, alreadySet: true };
    }
    await (0, auth_1.getAuth)().setCustomUserClaims(uid, { ...existing, [claimKey]: true });
    return { success: true, alreadySet: false };
});
/**
 * placesProxy — server-side proxy for all Google Places / Geocoding API calls.
 *
 * The API key is stored in Google Secret Manager and never sent to the client.
 * Requires authentication so anonymous callers cannot consume the quota.
 *
 * Usage on client:
 *   const fn = httpsCallable(functions, "placesProxy");
 *   const { data } = await fn({ action: "nearbySearch", lat, lng });
 */
exports.placesProxy = (0, https_1.onCall)({ ...callOpts, secrets: [googlePlacesKey] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    await checkRateLimit(request.auth.uid, "placesProxy");
    const payload = request.data;
    if (!payload?.action) {
        throw new https_1.HttpsError("invalid-argument", "Missing action.");
    }
    const key = googlePlacesKey.value();
    const BASE = "https://maps.googleapis.com/maps/api";
    // Everything that goes into a Google URL is checked first, so a caller
    // can't smuggle extra query parameters into the request.
    const coord = (v, max) => {
        const n = Number(v);
        if (!Number.isFinite(n) || Math.abs(n) > max) {
            throw new https_1.HttpsError("invalid-argument", "Invalid coordinates.");
        }
        return n;
    };
    const text = (v, optional = false) => {
        const t = String(v ?? "").trim();
        if ((!t && !optional) || t.length > 100)
            throw new https_1.HttpsError("invalid-argument", "Invalid text.");
        return t;
    };
    switch (payload.action) {
        case "nearbySearch": {
            const lat = coord(payload.lat, 90);
            const lng = coord(payload.lng, 180);
            const radiusMeters = Math.min(Math.max(Math.round(Number(payload.radiusMeters) || 5000), 100), 50000);
            const url = `${BASE}/place/nearbysearch/json` +
                `?location=${lat},${lng}&radius=${radiusMeters}&keyword=tattoo+shop&key=${key}`;
            const json = await fetchJson(url);
            if (json.status !== "OK" && json.status !== "ZERO_RESULTS") {
                throw new https_1.HttpsError("internal", `Places API error: ${json.status}`);
            }
            return {
                results: (json.results ?? []).map(mapNearbyResult),
            };
        }
        case "textSearch": {
            const city = text(payload.city);
            const country = text(payload.country, true);
            const q = encodeURIComponent(`tattoo shop in ${city}, ${country}`);
            const url = `${BASE}/place/textsearch/json?query=${q}&key=${key}`;
            const json = await fetchJson(url);
            if (json.status !== "OK" && json.status !== "ZERO_RESULTS") {
                throw new https_1.HttpsError("internal", `Places API error: ${json.status}`);
            }
            return {
                results: (json.results ?? []).map(mapTextResult),
            };
        }
        case "reverseGeocode": {
            const lat = coord(payload.lat, 90);
            const lng = coord(payload.lng, 180);
            const url = `${BASE}/geocode/json?latlng=${lat},${lng}&key=${key}`;
            const json = await fetchJson(url);
            if (json.status !== "OK" || !json.results?.length) {
                return { city: null, country: null };
            }
            const components = json.results[0].address_components ?? [];
            const get = (type) => components.find((c) => c.types.includes(type))?.long_name ?? "";
            return {
                city: get("locality") ||
                    get("administrative_area_level_2") ||
                    get("administrative_area_level_1") ||
                    null,
                country: get("country") || null,
            };
        }
        case "geocodeCity": {
            const city = text(payload.city);
            const country = text(payload.country, true);
            const address = encodeURIComponent(`${city}, ${country}`);
            const url = `${BASE}/geocode/json?address=${address}&key=${key}`;
            const json = await fetchJson(url);
            if (json.status !== "OK" || !json.results?.length) {
                return { latitude: null, longitude: null };
            }
            const loc = json.results[0].geometry.location;
            return { latitude: loc.lat, longitude: loc.lng };
        }
        case "placeDetails": {
            const placeId = String(payload.placeId ?? "");
            if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) {
                throw new https_1.HttpsError("invalid-argument", "Invalid placeId.");
            }
            const fields = "name,formatted_address,geometry,rating,user_ratings_total,formatted_phone_number,website";
            const url = `${BASE}/place/details/json?place_id=${placeId}&fields=${fields}&key=${key}`;
            const json = await fetchJson(url);
            if (json.status !== "OK") {
                throw new https_1.HttpsError("internal", `Places API error: ${json.status}`);
            }
            const r = json.result;
            return {
                placeId,
                name: r.name,
                address: r.formatted_address ?? r.vicinity ?? "",
                latitude: r.geometry.location.lat,
                longitude: r.geometry.location.lng,
                rating: r.rating ?? null,
                userRatingsTotal: r.user_ratings_total ?? null,
                phone: r.formatted_phone_number ?? null,
                website: r.website ?? null,
            };
        }
        default:
            throw new https_1.HttpsError("invalid-argument", "Unknown action.");
    }
});
// ─── exchangeGoogleCalendarCode ───────────────────────────────────────────────
/**
 * Server-side Google OAuth code exchange for Google Calendar.
 *
 * The client sends the authorization code + PKCE verifier; we exchange it
 * for an access token + refresh token here so the client_secret never leaves
 * the server.  The refresh token is stored on the artist's Firestore doc via
 * Admin SDK (bypasses client security rules).
 *
 * Setup:
 *   1. In Google Cloud Console → APIs & Services → Credentials, create an
 *      OAuth 2.0 Client ID (type: Web application).
 *   2. Add your redirect URI: https://<region>-<project>.cloudfunctions.net/exchangeGoogleCalendarCode
 *      AND the Expo redirect URI used by expo-auth-session (e.g. inkflow://auth).
 *   3. Run:
 *        firebase functions:secrets:set GOOGLE_CALENDAR_CLIENT_ID
 *        firebase functions:secrets:set GOOGLE_CALENDAR_CLIENT_SECRET
 */
exports.exchangeGoogleCalendarCode = (0, https_1.onCall)({ ...callOpts, secrets: [googleCalendarClientId, googleCalendarSecret] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    await checkRateLimit(request.auth.uid, "calendar");
    if (!(await isArtistAccount(request.auth.uid))) {
        throw new https_1.HttpsError("permission-denied", "Only artists can connect a calendar.");
    }
    const { code, codeVerifier, redirectUri } = request.data;
    if (!code || !redirectUri) {
        throw new https_1.HttpsError("invalid-argument", "code and redirectUri are required.");
    }
    const clientId = googleCalendarClientId.value();
    const clientSecret = googleCalendarSecret.value();
    // Exchange the authorization code for tokens
    const body = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
    });
    const res = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
    });
    if (!res.ok) {
        // Log Google's answer for us; the app only gets a generic error.
        console.error("[exchangeGoogleCalendarCode] token exchange failed:", res.status, await res.text());
        throw new https_1.HttpsError("internal", "Token exchange failed.");
    }
    const tokens = await res.json();
    // Tokens go to userSecrets/{uid}, which no app user can read. The artist
    // profile is readable by every signed-in user, so it only gets the
    // "connected" flag (before, the tokens themselves were stored there).
    const db = (0, firestore_1.getFirestore)();
    await db.collection("userSecrets").doc(request.auth.uid).set({
        googleCalendar: {
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token ?? null,
            updatedAt: new Date(),
        },
    }, { merge: true });
    await db.collection("users").doc(request.auth.uid).update({
        "integrations.googleCalendar.connected": true,
        "integrations.googleCalendar.accessToken": firestore_1.FieldValue.delete(),
        "integrations.googleCalendar.refreshToken": firestore_1.FieldValue.delete(),
        "integrations.googleCalendar.connectedAt": new Date(),
        "integrations.googleCalendar.calendarId": "primary",
    });
    return { success: true };
});
/**
 * disconnectGoogleCalendar — callable by an artist. Revokes the Google token,
 * deletes it from userSecrets and clears the connected flag.
 */
exports.disconnectGoogleCalendar = (0, https_1.onCall)(callOpts, async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    const uid = request.auth.uid;
    const db = (0, firestore_1.getFirestore)();
    const secrets = await getCalendarTokens(uid);
    const token = secrets?.refreshToken ?? secrets?.accessToken;
    if (token) {
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" })
            .catch((err) => console.warn("[disconnectGoogleCalendar] revoke failed:", err));
    }
    await db.collection("userSecrets").doc(uid).set({ googleCalendar: firestore_1.FieldValue.delete() }, { merge: true });
    await db.collection("users").doc(uid).update({
        "integrations.googleCalendar": {
            connected: false, calendarId: null, connectedAt: null, accessToken: null, refreshToken: null,
        },
    });
    return { success: true };
});
/**
 * Reads an artist's Google Calendar tokens. Older accounts still have them
 * on the public profile: those are moved to userSecrets on first use.
 */
async function getCalendarTokens(artistId) {
    const db = (0, firestore_1.getFirestore)();
    const secret = (await db.collection("userSecrets").doc(artistId).get()).data()?.googleCalendar;
    if (secret?.accessToken || secret?.refreshToken) {
        return { accessToken: secret.accessToken ?? null, refreshToken: secret.refreshToken ?? null };
    }
    const legacy = (await db.collection("users").doc(artistId).get()).data()?.integrations?.googleCalendar;
    if (!legacy?.accessToken && !legacy?.refreshToken)
        return null;
    const tokens = { accessToken: legacy.accessToken ?? null, refreshToken: legacy.refreshToken ?? null };
    await db.collection("userSecrets").doc(artistId).set({ googleCalendar: { ...tokens, updatedAt: new Date() } }, { merge: true });
    await db.collection("users").doc(artistId).update({
        "integrations.googleCalendar.accessToken": firestore_1.FieldValue.delete(),
        "integrations.googleCalendar.refreshToken": firestore_1.FieldValue.delete(),
    });
    return tokens;
}
// ─── onAppointmentConfirmed ───────────────────────────────────────────────────
/**
 * Firestore trigger: fires whenever an appointment document is updated.
 * When the status transitions to "confirmed" and the artist has Google Calendar
 * connected, this function:
 *   1. Fetches the artist's stored tokens (refresh if expired)
 *   2. Looks up the slot to get the start/end times
 *   3. Creates a Google Calendar event
 *   4. Writes the calendarEventId back to the appointment document
 */
exports.onAppointmentConfirmed = (0, firestore_2.onDocumentUpdated)({ document: "appointments/{appointmentId}", secrets: [googleCalendarClientId, googleCalendarSecret] }, async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    // Only fire when transitioning to "confirmed"
    if (!before || !after)
        return;
    if (before.status === "confirmed" || after.status !== "confirmed")
        return;
    // Skip if calendar event already created
    if (after.calendarEventId)
        return;
    const { artistId, slotId, clientName, tattooDescription } = after;
    // Fetch artist profile to get Google Calendar tokens
    const db = (0, firestore_1.getFirestore)();
    const artistSnap = await db.collection("users").doc(artistId).get();
    const artist = artistSnap.data();
    const gcal = artist?.integrations?.googleCalendar;
    if (!gcal?.connected)
        return; // Calendar not connected
    const stored = await getCalendarTokens(artistId);
    if (!stored?.accessToken && !stored?.refreshToken)
        return;
    // Fetch the slot for start/end times
    const slotSnap = await db.collection("slots").doc(slotId).get();
    const slot = slotSnap.data();
    if (!slot)
        return;
    const startTime = slot.startTime?.toDate?.() ?? new Date(slot.startTime);
    const endTime = slot.endTime?.toDate?.() ?? new Date(slot.endTime);
    // Get a valid access token (refresh if needed)
    let accessToken;
    try {
        accessToken = await getValidAccessToken(stored.accessToken ?? "", stored.refreshToken, artistId, googleCalendarClientId.value(), googleCalendarSecret.value());
    }
    catch {
        // Token refresh failed — skip silently (artist can reconnect)
        return;
    }
    // Build the calendar event
    const event_ = {
        summary: `Tattoo Session — ${clientName}`,
        description: tattooDescription ? `Tattoo: ${tattooDescription}` : undefined,
        start: { dateTime: startTime.toISOString() },
        end: { dateTime: endTime.toISOString() },
        reminders: {
            useDefault: false,
            overrides: [
                { method: "popup", minutes: 60 },
                { method: "email", minutes: 1440 },
            ],
        },
    };
    const calRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${gcal.calendarId ?? "primary"}/events`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(event_),
    });
    if (!calRes.ok)
        return; // Log failure silently; don't block the confirmation
    const calData = await calRes.json();
    // Write the event ID back so the client can link to it
    await event.data.after.ref.update({ calendarEventId: calData.id });
});
/**
 * Refreshes an expired Google Calendar access token using the stored refresh
 * token and persists the new access token to Firestore.
 */
async function getValidAccessToken(currentToken, refreshToken, artistId, clientId, clientSecret) {
    // Quick validity check — try a lightweight API call
    if (currentToken) {
        const checkRes = await fetch("https://oauth2.googleapis.com/tokeninfo", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ access_token: currentToken }).toString(),
        });
        if (checkRes.ok)
            return currentToken; // Still valid
    }
    if (!refreshToken)
        throw new Error("No refresh token stored.");
    const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
    });
    const res = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
    });
    if (!res.ok)
        throw new Error("Token refresh failed.");
    const tokens = await res.json();
    // Persist the fresh token (private collection, never the public profile)
    await (0, firestore_1.getFirestore)()
        .collection("userSecrets")
        .doc(artistId)
        .set({ googleCalendar: { accessToken: tokens.access_token, updatedAt: new Date() } }, { merge: true });
    return tokens.access_token;
}
// ─── Push notifications ────────────────────────────────────────────────────────
/**
 * Send an Expo push notification to one or more tokens.
 * Batches into ≤100-token chunks as required by the Expo Push API.
 * Silently drops invalid/expired tokens (error: "DeviceNotRegistered").
 */
async function sendExpoPush(tokens, title, body, data) {
    const validTokens = tokens.filter((t) => t.startsWith("ExponentPushToken["));
    if (validTokens.length === 0)
        return;
    // Chunk into groups of 100
    const chunks = [];
    for (let i = 0; i < validTokens.length; i += 100) {
        chunks.push(validTokens.slice(i, i + 100));
    }
    for (const chunk of chunks) {
        const messages = chunk.map((to) => ({ to, title, body, data, sound: "default" }));
        try {
            await fetch("https://exp.host/--/api/v2/push/send", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(messages),
            });
        }
        catch (err) {
            // Non-blocking — a failed push should never break the main write flow
            console.error("[sendExpoPush] Failed to call Expo Push API:", err);
        }
    }
}
/**
 * Helper: fetch a user's fcmTokens and notificationPreferences from Firestore.
 * Returns { tokens: [], prefs: {} } if the document doesn't exist.
 */
async function getUserPushData(uid) {
    const db = (0, firestore_1.getFirestore)();
    // Tokens now live in the private pushTokens/{uid} doc. Profiles saved
    // before that still carry fcmTokens; clients' profiles are in clientProfiles.
    const [pushSnap, userSnap, clientSnap] = await Promise.all([
        db.collection("pushTokens").doc(uid).get(),
        db.collection("users").doc(uid).get(),
        db.collection("clientProfiles").doc(uid).get(),
    ]);
    const user = userSnap.data() ?? {};
    const client = clientSnap.data() ?? {};
    const tokens = new Set([
        ...(pushSnap.data()?.tokens ?? []),
        ...(user.fcmTokens ?? []),
        ...(client.fcmTokens ?? []),
    ]);
    return {
        tokens: [...tokens],
        prefs: (user.notificationPreferences ?? client.notificationPreferences) ?? {},
    };
}
// ─── onNewMessage ─────────────────────────────────────────────────────────────
/**
 * Firestore trigger: fires when a new message document is created inside
 * a conversation's messages sub-collection.
 *
 * Sends a push notification to the *recipient* (the other party in the
 * conversation), provided they haven't muted the conversation.
 *
 * Notification payload:
 *   title: sender's name
 *   body:  message preview (first 80 chars, or "📷 Photo" for image-only)
 *   data:  { type: "new_message", conversationId }
 */
exports.onNewMessage = (0, firestore_2.onDocumentCreated)("conversations/{conversationId}/messages/{messageId}", async (event) => {
    const msg = event.data?.data();
    if (!msg)
        return;
    const { conversationId } = event.params;
    const { senderId, content, mediaUrls } = msg;
    // Fetch conversation to get participant IDs and names
    const convSnap = await (0, firestore_1.getFirestore)()
        .collection("conversations")
        .doc(conversationId)
        .get();
    const conv = convSnap.data();
    if (!conv)
        return;
    // Determine recipient from who actually sent it (rules check senderId),
    // not from the senderRole field, which the sender writes themselves.
    if (senderId !== conv.artistId && senderId !== conv.clientId)
        return;
    const senderRole = senderId === conv.artistId ? "artist" : "client";
    const recipientId = senderRole === "artist" ? conv.clientId : conv.artistId;
    const senderName = senderRole === "artist" ? conv.artistName : conv.clientName;
    const { tokens, prefs } = await getUserPushData(recipientId);
    // Respect the recipient's newMessage preference (default on if not set)
    if (tokens.length === 0 || prefs.newMessage === false)
        return;
    const bodyText = content?.trim()
        ? content.slice(0, 80)
        : mediaUrls?.length
            ? "📷 Photo"
            : "New message";
    await sendExpoPush(tokens, senderName, bodyText, {
        type: "new_message",
        conversationId,
    });
});
// ─── onAppointmentStatusChanged ───────────────────────────────────────────────
/**
 * Firestore trigger: fires when an appointment document is updated.
 * Sends push notifications on meaningful status transitions:
 *
 *  pending    → confirmed  : notify the client  ("Your booking is confirmed!")
 *  *          → cancelled  : notify the other party
 *  confirmed  → completed  : notify the client  ("Thanks for your session!")
 *
 * This is intentionally separate from the Google Calendar trigger so each
 * concern (push vs calendar) can fail independently.
 */
exports.onAppointmentStatusChanged = (0, firestore_2.onDocumentUpdated)("appointments/{appointmentId}", async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after)
        return;
    const prevStatus = before.status;
    const nextStatus = after.status;
    if (prevStatus === nextStatus)
        return;
    const { artistId, clientId, artistName, clientName } = after;
    let recipientId = null;
    let title = "";
    let body = "";
    if (nextStatus === "confirmed" && prevStatus === "requested") {
        recipientId = clientId;
        title = "Booking Confirmed! 🎉";
        body = `${artistName} confirmed your tattoo appointment.`;
    }
    else if (nextStatus === "cancelled_by_client" || nextStatus === "cancelled_by_artist") {
        // Notify whichever party didn't cancel
        recipientId = nextStatus === "cancelled_by_client" ? artistId : clientId;
        const otherName = recipientId === clientId ? artistName : clientName;
        title = "Appointment Cancelled";
        body = `Your appointment with ${otherName} was cancelled.`;
    }
    else if (nextStatus === "completed") {
        recipientId = clientId;
        title = "Session Complete ✓";
        body = `Thanks for your session with ${artistName}! Leave a review?`;
    }
    if (!recipientId)
        return;
    const { tokens, prefs } = await getUserPushData(recipientId);
    if (tokens.length === 0)
        return;
    // Respect bookingConfirmed preference for confirm/complete, newBookingRequest for cancels to artist
    if (nextStatus === "confirmed" && prefs.bookingConfirmed === false)
        return;
    if (nextStatus === "completed" && prefs.bookingConfirmed === false)
        return;
    await sendExpoPush(tokens, title, body, {
        type: "appointment_status",
        appointmentId: event.params.appointmentId,
        status: nextStatus,
    });
});
// ─── onNewBookingRequest ──────────────────────────────────────────────────────
/**
 * Firestore trigger: fires when a new appointment document is created.
 * Notifies the artist that they have a new booking request.
 */
exports.onNewBookingRequest = (0, firestore_2.onDocumentCreated)("appointments/{appointmentId}", async (event) => {
    const appt = event.data?.data();
    if (!appt)
        return;
    const { artistId, clientName } = appt;
    const { tokens, prefs } = await getUserPushData(artistId);
    if (tokens.length === 0 || prefs.newBookingRequest === false)
        return;
    await sendExpoPush(tokens, "New Booking Request 📅", `${clientName} wants to book a session with you.`, { type: "new_booking", appointmentId: event.params.appointmentId });
});
// ─── Payments (Stripe) ────────────────────────────────────────────────────────
/**
 * createDepositPaymentIntent — callable from the client.
 *
 * Creates a Stripe PaymentIntent for a booking deposit and returns the
 * client secret so the app can complete the payment using the Stripe SDK.
 *
 * The amount is read from the appointment document server-side so the
 * client cannot manipulate it. The PaymentIntent ID is stored on the
 * appointment document so the webhook can later mark it as paid.
 *
 * Setup:
 *   firebase functions:secrets:set STRIPE_SECRET_KEY
 *   (set STRIPE_WEBHOOK_SECRET for the webhook handler below)
 *
 * Usage (client-side):
 *   const { clientSecret } = await callFunction("createDepositPaymentIntent", { appointmentId });
 *   await initPaymentSheet({ paymentIntentClientSecret: clientSecret, ... });
 */
exports.createDepositPaymentIntent = (0, https_1.onCall)({ ...callOpts, secrets: [stripeSecretKey] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    await checkRateLimit(request.auth.uid, "payment");
    const { appointmentId } = request.data;
    if (typeof appointmentId !== "string" || !appointmentId || appointmentId.includes("/")) {
        throw new https_1.HttpsError("invalid-argument", "appointmentId is required.");
    }
    const db = (0, firestore_1.getFirestore)();
    const apptSnap = await db.collection("appointments").doc(appointmentId).get();
    const appt = apptSnap.data();
    if (!appt) {
        throw new https_1.HttpsError("not-found", "Appointment not found.");
    }
    if (appt.clientId !== request.auth.uid) {
        throw new https_1.HttpsError("permission-denied", "Not your appointment.");
    }
    if (appt.depositPaid) {
        throw new https_1.HttpsError("failed-precondition", "Deposit already paid.");
    }
    // Only a booking the artist accepted can take a deposit.
    if (appt.status !== "confirmed") {
        throw new https_1.HttpsError("failed-precondition", "This booking can't take a deposit right now.");
    }
    if (appt.flashId) {
        const f = (await db.collection("flashDesigns").doc(appt.flashId).get()).data();
        const heldUntil = f?.heldUntil?.toDate?.() ?? null;
        if (!f || f.heldBy !== appointmentId || !heldUntil || heldUntil <= new Date()) {
            throw new https_1.HttpsError("deadline-exceeded", "Your hold on this flash ran out. Claim it again if it's still free.");
        }
    }
    const depositAmount = appt.depositAmount ?? 0;
    if (depositAmount <= 0) {
        throw new https_1.HttpsError("failed-precondition", "No deposit required for this appointment.");
    }
    const stripe = new stripe_1.default(stripeSecretKey.value());
    // Charge in the artist's currency (copied onto the appointment at request
    // time). Older appointments have none; Inkflow launches in Portugal.
    const currency = String(appt.currency ?? "EUR").toLowerCase();
    // Stripe amounts are in the smallest currency unit: cents for EUR/USD, but
    // zero-decimal currencies (JPY, KRW, CLP) are charged in whole units.
    const ZERO_DECIMAL = ["jpy", "krw", "clp"];
    const amount = ZERO_DECIMAL.includes(currency)
        ? Math.round(depositAmount)
        : Math.round(depositAmount * 100);
    // The deposit goes to the artist's Stripe account. Check the account live
    // so a disabled account can never receive a new charge.
    const payout = (await db.collection("artistPayouts").doc(appt.artistId).get()).data();
    if (!payout?.stripeAccountId) {
        throw new https_1.HttpsError("failed-precondition", "This artist can't take deposits yet.");
    }
    const account = await stripe.accounts.retrieve(payout.stripeAccountId);
    if (!account.charges_enabled) {
        await syncPayoutStatus(appt.artistId, account);
        throw new https_1.HttpsError("failed-precondition", "This artist can't take deposits yet.");
    }
    if (amount < 50 || amount > 1000000) {
        throw new https_1.HttpsError("failed-precondition", "Deposit amount is out of range.");
    }
    // Opening the payment sheet twice must not create two charges: reuse the
    // PaymentIntent we already made if it's still waiting for payment.
    if (appt.stripePaymentIntentId) {
        try {
            const existing = await stripe.paymentIntents.retrieve(appt.stripePaymentIntentId);
            const reusable = ["requires_payment_method", "requires_confirmation", "requires_action"];
            if (reusable.includes(existing.status) && existing.amount === amount && existing.currency === currency) {
                return { clientSecret: existing.client_secret };
            }
            if (existing.status === "succeeded" || existing.status === "processing") {
                throw new https_1.HttpsError("failed-precondition", "This deposit is already being paid.");
            }
        }
        catch (err) {
            if (err instanceof https_1.HttpsError)
                throw err;
            // Unknown or deleted PaymentIntent: fall through and make a new one.
        }
    }
    const feePercent = Math.min(Math.max(platformFeePercent.value(), 0), 30);
    const applicationFee = Math.round((amount * feePercent) / 100);
    const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency,
        metadata: {
            appointmentId,
            clientId: request.auth.uid,
            artistId: appt.artistId,
        },
        // Destination charge: the artist is the merchant of record and receives
        // the deposit minus Inkflow's fee (if any).
        on_behalf_of: account.id,
        transfer_data: { destination: account.id },
        ...(applicationFee > 0 ? { application_fee_amount: applicationFee } : {}),
        // Automatic payment methods covers cards, Apple Pay, Google Pay, etc.
        automatic_payment_methods: { enabled: true },
    }, {
        // Double taps within the same state reuse one PaymentIntent
        idempotencyKey: `deposit-${appointmentId}-${amount}-${currency}-${appt.stripePaymentIntentId ?? "first"}`,
    });
    // Persist the PaymentIntent ID so the webhook can match it
    await apptSnap.ref.update({ stripePaymentIntentId: paymentIntent.id });
    return { clientSecret: paymentIntent.client_secret };
});
/**
 * stripeWebhook — HTTP endpoint called by Stripe when payment events occur.
 *
 * Listens for `payment_intent.succeeded` to mark the deposit as paid on
 * the appointment document. Stripe guarantees at-least-once delivery, so
 * the update is idempotent (depositPaid: true is safe to write twice).
 *
 * Register this URL in your Stripe dashboard → Webhooks:
 *   https://<region>-<project>.cloudfunctions.net/stripeWebhook
 *
 * Events to listen for (in Stripe dashboard):
 *   payment_intent.succeeded
 *   payment_intent.payment_failed
 */
exports.stripeWebhook = (0, https_1.onRequest)({ secrets: [stripeSecretKey, stripeWebhookSecret] }, async (req, res) => {
    const sig = req.headers["stripe-signature"];
    if (!sig) {
        res.status(400).send("Missing Stripe signature");
        return;
    }
    let event;
    try {
        const stripe = new stripe_1.default(stripeSecretKey.value());
        // req.rawBody is populated by Cloud Functions HTTP triggers
        event = stripe.webhooks.constructEvent(req.rawBody, sig, stripeWebhookSecret.value());
    }
    catch (err) {
        console.error("[stripeWebhook] Signature verification failed:", err);
        res.status(400).send("Webhook signature invalid");
        return;
    }
    if (event.type === "payment_intent.succeeded") {
        const pi = event.data.object;
        const { appointmentId } = pi.metadata;
        if (appointmentId) {
            const db = (0, firestore_1.getFirestore)();
            const appt = (await db.collection("appointments").doc(appointmentId).get()).data();
            if (!appt || appt.clientId !== pi.metadata.clientId) {
                console.error(`[stripeWebhook] PI ${pi.id} doesn't match appointment ${appointmentId}`);
                res.status(200).send("ok");
                return;
            }
            // Already paid with another PaymentIntent, or cancelled while paying:
            // give this payment back in full instead of keeping it.
            const duplicate = appt.depositPaid === true && appt.stripePaymentIntentId !== pi.id;
            const cancelled = String(appt.status ?? "").startsWith("cancelled");
            if (duplicate || cancelled) {
                if (!(appt.depositPaid === true && appt.stripePaymentIntentId === pi.id)) {
                    await new stripe_1.default(stripeSecretKey.value()).refunds.create({ payment_intent: pi.id, reverse_transfer: true, refund_application_fee: true }, { idempotencyKey: `refund-unwanted-${pi.id}` });
                    console.warn(`[stripeWebhook] refunded ${pi.id} (${duplicate ? "duplicate" : "cancelled"} ${appointmentId})`);
                }
                res.status(200).send("ok");
                return;
            }
            if (appt.depositPaid === true) {
                res.status(200).send("ok"); // Stripe retried an event we already handled
                return;
            }
            if (appt?.flashId) {
                const won = await settleFlashClaim(new stripe_1.default(stripeSecretKey.value()), appointmentId, appt.flashId, appt.clientId, pi.id);
                if (!won) {
                    res.status(200).send("ok");
                    return;
                }
            }
            const artistDoc = appt?.artistId
                ? (await db.collection("users").doc(appt.artistId).get()).data()
                : undefined;
            await db.collection("appointments").doc(appointmentId).update({
                // Freeze the artist's cancellation window for this booking
                cancellationWindowHours: artistDoc?.cancellationWindowHours ?? DEFAULT_CANCELLATION_HOURS,
                depositPaid: true,
                depositPaidAt: new Date(),
                stripePaymentIntentId: pi.id,
                status: "deposit_paid",
            });
            console.log(`[stripeWebhook] Deposit paid for appointment ${appointmentId}`);
        }
    }
    else if (event.type === "payment_intent.payment_failed") {
        const pi = event.data.object;
        console.warn(`[stripeWebhook] Payment failed for PI ${pi.id}:`, pi.last_payment_error?.message);
    }
    res.status(200).send("ok");
});
// ─── Stripe Connect (artist payouts) ──────────────────────────────────────────
/**
 * Deposits go straight to the artist. Each artist gets a Stripe Express
 * account; deposits are destination charges on the artist's behalf, so the
 * artist is the merchant of record and Stripe handles their KYC and payouts.
 * Inkflow can keep a platform fee (PLATFORM_FEE_PERCENT, default 0).
 *
 * Private payout state lives in artistPayouts/{artistId} (owner can read,
 * only these functions write). The public artist profile only gets a
 * `depositsEnabled` flag so clients know whether a deposit can be taken.
 */
const platformFeePercent = (0, params_1.defineInt)("PLATFORM_FEE_PERCENT", { default: 0 });
/** Countries where Stripe supports Express accounts for this use. */
const CONNECT_COUNTRIES = new Set([
    "AT", "AU", "BE", "BG", "CA", "CH", "CY", "CZ", "DE", "DK", "EE", "ES", "FI",
    "FR", "GB", "GR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "NO",
    "NZ", "PL", "PT", "RO", "SE", "SI", "SK", "US",
]);
function connectReturnUrl(state) {
    const project = process.env.GCLOUD_PROJECT ?? process.env.GCP_PROJECT;
    return `https://us-central1-${project}.cloudfunctions.net/stripeConnectReturn?state=${state}`;
}
async function syncPayoutStatus(artistId, account) {
    const db = (0, firestore_1.getFirestore)();
    const status = {
        stripeAccountId: account.id,
        country: account.country ?? null,
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    };
    await db.collection("artistPayouts").doc(artistId).set(status, { merge: true });
    await db.collection("users").doc(artistId).update({
        depositsEnabled: account.charges_enabled,
    });
    return {
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
    };
}
async function requireArtist(uid) {
    const snap = await (0, firestore_1.getFirestore)().collection("users").doc(uid).get();
    if (snap.data()?.role !== "artist")
        throw new https_1.HttpsError("permission-denied", "Only artists can set up payouts.");
    return snap.data();
}
/**
 * createConnectOnboardingLink — callable by an artist. Creates their Express
 * account on first use (country picked in the app) and returns a one-time
 * Stripe onboarding URL. Calling it again resumes onboarding.
 */
exports.createConnectOnboardingLink = (0, https_1.onCall)({ ...callOpts, secrets: [stripeSecretKey] }, async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    await checkRateLimit(request.auth.uid, "connect");
    const uid = request.auth.uid;
    await requireArtist(uid);
    const stripe = new stripe_1.default(stripeSecretKey.value());
    const db = (0, firestore_1.getFirestore)();
    const payoutRef = db.collection("artistPayouts").doc(uid);
    const existing = (await payoutRef.get()).data();
    let accountId = existing?.stripeAccountId;
    if (!accountId) {
        const country = String(request.data?.country ?? "").toUpperCase();
        if (!CONNECT_COUNTRIES.has(country)) {
            throw new https_1.HttpsError("invalid-argument", "Payouts are not available in this country yet.");
        }
        const account = await stripe.accounts.create({
            type: "express",
            country,
            // From Auth: the public profile doesn't hold the email
            email: (await (0, auth_1.getAuth)().getUser(uid)).email ?? undefined,
            business_type: "individual",
            capabilities: {
                card_payments: { requested: true },
                transfers: { requested: true },
            },
            business_profile: {
                mcc: "7299", // miscellaneous personal services (tattoo studios)
                product_description: "Tattoo booking deposits via Inkflow",
            },
            metadata: { artistId: uid },
        }, 
        // Two taps on "Set up" must not create two accounts
        { idempotencyKey: `connect-account-${uid}` });
        accountId = account.id;
        await syncPayoutStatus(uid, account);
    }
    const link = await stripe.accountLinks.create({
        account: accountId,
        type: "account_onboarding",
        return_url: connectReturnUrl("return"),
        refresh_url: connectReturnUrl("refresh"),
    });
    return { url: link.url };
});
/** refreshConnectStatus — callable by an artist; reads the account from Stripe. */
exports.refreshConnectStatus = (0, https_1.onCall)({ ...callOpts, secrets: [stripeSecretKey] }, async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    await checkRateLimit(request.auth.uid, "connect");
    const uid = request.auth.uid;
    const snap = await (0, firestore_1.getFirestore)().collection("artistPayouts").doc(uid).get();
    const accountId = snap.data()?.stripeAccountId;
    if (!accountId) {
        return { hasAccount: false, chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false };
    }
    const stripe = new stripe_1.default(stripeSecretKey.value());
    const account = await stripe.accounts.retrieve(accountId);
    return { hasAccount: true, ...(await syncPayoutStatus(uid, account)) };
});
/** createConnectDashboardLink — callable; opens the artist's Stripe Express dashboard. */
exports.createConnectDashboardLink = (0, https_1.onCall)({ ...callOpts, secrets: [stripeSecretKey] }, async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    await checkRateLimit(request.auth.uid, "connect");
    const snap = await (0, firestore_1.getFirestore)().collection("artistPayouts").doc(request.auth.uid).get();
    const accountId = snap.data()?.stripeAccountId;
    if (!accountId)
        throw new https_1.HttpsError("failed-precondition", "No payout account yet.");
    const stripe = new stripe_1.default(stripeSecretKey.value());
    const link = await stripe.accounts.createLoginLink(accountId);
    return { url: link.url };
});
/**
 * stripeConnectReturn — Stripe sends the artist here after onboarding. Account
 * links need an https URL, so this bounces back into the app's deep link,
 * which closes the in-app browser.
 */
exports.stripeConnectReturn = (0, https_1.onRequest)(async (req, res) => {
    const state = req.query.state === "refresh" ? "refresh" : "return";
    res.redirect(302, `inkflow://payouts?state=${state}`);
});
// ─── Weekly flash drop ────────────────────────────────────────────────────────
const FLASH_HOLD_MINUTES = 15;
/**
 * claimFlash — callable by a client. Holds a flash design for 15 minutes and
 * creates a confirmed appointment for it, so the client can pay the deposit.
 * The first deposit paid wins: the webhook marks the design claimed. Runs in a
 * transaction so two clients can never hold the same design at once.
 */
exports.claimFlash = (0, https_1.onCall)(callOpts, async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    const uid = request.auth.uid;
    await checkRateLimit(uid, "claimFlash");
    const { flashId, bodyPlacement } = (request.data ?? {});
    if (typeof flashId !== "string" || !flashId || flashId.includes("/")) {
        throw new https_1.HttpsError("invalid-argument", "flashId is required.");
    }
    const placement = String(bodyPlacement ?? "").trim().slice(0, 100);
    const db = (0, firestore_1.getFirestore)();
    // Clients live in clientProfiles (the old check only looked at users/, so
    // real client accounts were refused).
    const user = await getClientProfile(uid);
    if (!user)
        throw new https_1.HttpsError("permission-denied", "Only clients can claim flash.");
    const flashRef = db.collection("flashDesigns").doc(flashId);
    const apptRef = db.collection("appointments").doc();
    const now = new Date();
    await db.runTransaction(async (tx) => {
        const snap = await tx.get(flashRef);
        const f = snap.data();
        if (!f)
            throw new https_1.HttpsError("not-found", "Design not found.");
        if (f.status === "claimed")
            throw new https_1.HttpsError("failed-precondition", "Already claimed.");
        const heldUntil = f.heldUntil?.toDate?.() ?? null;
        if (f.status === "held" && heldUntil && heldUntil > now) {
            throw new https_1.HttpsError("failed-precondition", "Someone is paying for this design right now.");
        }
        if (!(f.deposit > 0))
            throw new https_1.HttpsError("failed-precondition", "This design has no deposit.");
        const artistSnap = await tx.get(db.collection("users").doc(f.artistId));
        if (!artistSnap.data()?.depositsEnabled) {
            throw new https_1.HttpsError("failed-precondition", "This artist can't take deposits yet.");
        }
        // An expired hold leaves a stale unpaid appointment behind: close it.
        if (f.status === "held" && f.heldBy) {
            tx.update(db.collection("appointments").doc(f.heldBy), {
                status: "cancelled_by_client",
                updatedAt: now,
            });
        }
        tx.set(apptRef, {
            slotId: "",
            flashId,
            artistId: f.artistId,
            clientId: uid,
            clientName: user.displayName ?? "",
            clientAvatarUrl: user.avatarUrl ?? null,
            status: "confirmed",
            tattooDescription: `Flash: ${f.title}`,
            tattooStyle: null,
            referenceImageUrls: [f.imageUrl],
            bodyPlacement: placement,
            estimatedSizeCm: f.sizeCm ?? null,
            budget: f.price ?? null,
            currency: f.currency ?? "EUR",
            preferredChannel: "in_app",
            clientNotes: "",
            artistNotes: "",
            depositPaid: false,
            depositAmount: f.deposit,
            confirmedAt: now,
            completedAt: null,
            createdAt: now,
            updatedAt: now,
        });
        tx.update(flashRef, {
            status: "held",
            heldBy: apptRef.id,
            heldUntil: new Date(now.getTime() + FLASH_HOLD_MINUTES * 60 * 1000),
        });
    });
    return { appointmentId: apptRef.id };
});
/**
 * Called from the webhook once a flash deposit is paid. Marks the design
 * claimed if this appointment still holds it. If the hold ran out and
 * someone else claimed it meanwhile, refunds the payment in full.
 */
async function settleFlashClaim(stripe, appointmentId, flashId, clientId, paymentIntentId) {
    const db = (0, firestore_1.getFirestore)();
    const flashRef = db.collection("flashDesigns").doc(flashId);
    const won = await db.runTransaction(async (tx) => {
        const f = (await tx.get(flashRef)).data();
        if (!f)
            return false;
        if (f.status === "claimed")
            return f.appointmentId === appointmentId;
        // Held by us, or nobody took it after our hold ran out: it's ours.
        if (f.heldBy === appointmentId || f.status === "available" ||
            (f.status === "held" && (f.heldUntil?.toDate?.() ?? new Date(0)) <= new Date())) {
            tx.update(flashRef, {
                status: "claimed",
                claimedBy: clientId,
                appointmentId,
                heldBy: null,
                heldUntil: null,
            });
            return true;
        }
        return false;
    });
    if (!won) {
        await stripe.refunds.create({
            payment_intent: paymentIntentId,
            reverse_transfer: true,
            refund_application_fee: true,
        });
        await db.collection("appointments").doc(appointmentId).update({
            status: "cancelled_by_artist",
            artistNotes: "Flash already claimed by another client. Deposit refunded automatically.",
            updatedAt: new Date(),
        });
        console.warn(`[flash] ${flashId} lost by ${appointmentId}; refunded ${paymentIntentId}`);
    }
    return won;
}
// ─── Arrivals board alerts ────────────────────────────────────────────────────
function normaliseCity(city) {
    return city.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}
/**
 * When a trip becomes public, push a notification to clients who asked to
 * hear when an artist of one of this artist's styles comes to that city
 * (arrivalAlerts, set from the arrivals board).
 */
exports.onTripPublished = (0, firestore_2.onDocumentWritten)("trips/{tripId}", async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!after?.isPublic || before?.isPublic)
        return; // only on becoming public
    const db = (0, firestore_1.getFirestore)();
    const artist = (await db.collection("users").doc(after.artistId).get()).data();
    const styles = (artist?.styles ?? []).slice(0, 10);
    if (!artist || styles.length === 0)
        return;
    const key = normaliseCity(String(after.destinationCity ?? ""));
    const alerts = await db
        .collection("arrivalAlerts")
        .where("cityKey", "==", key)
        .where("style", "in", styles)
        .get();
    const clientIds = [...new Set(alerts.docs.map((d) => d.data().clientId))];
    const start = after.startDate?.toDate?.() ?? new Date(after.startDate);
    for (const clientId of clientIds) {
        const { tokens, prefs } = await getUserPushData(clientId);
        if (tokens.length === 0 || prefs.arrivals === false)
            continue;
        const pt = String((await db.collection("users").doc(clientId).get()).data()?.preferences?.language ?? "")
            .startsWith("pt");
        const date = start.toLocaleDateString(pt ? "pt-PT" : "en-GB", { day: "numeric", month: "short" });
        await sendExpoPush(tokens, pt ? `Chegada: ${artist.displayName}` : `Arriving: ${artist.displayName}`, pt
            ? `Vem a ${after.destinationCity} a ${date}. Reserva antes que esgote.`
            : `Coming to ${after.destinationCity} on ${date}. Book before it fills up.`, { type: "arrival", tripId: event.params.tripId, artistId: after.artistId });
    }
});
// ─── Cancellation refunds ─────────────────────────────────────────────────────
const DEFAULT_CANCELLATION_HOURS = 48;
/** Same rule as src/utils/cancellation.ts — keep in sync. */
function shouldRefundDeposit(cancelledBy, sessionStart, windowHours, now) {
    if (cancelledBy === "artist")
        return true;
    const hours = windowHours ?? DEFAULT_CANCELLATION_HOURS;
    if (hours <= 0)
        return false;
    if (!sessionStart)
        return true;
    return now.getTime() <= sessionStart.getTime() - hours * 3600000;
}
/**
 * When a paid appointment is cancelled, refund the deposit according to the
 * artist's cancellation window (snapshotted on the appointment when the
 * deposit was paid). Artist cancellations always refund in full. A cancelled
 * flash claim puts the design back on the sheet.
 */
exports.onAppointmentCancelled = (0, firestore_2.onDocumentUpdated)({ document: "appointments/{appointmentId}", secrets: [stripeSecretKey] }, async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after || before.status === after.status)
        return;
    const cancelledBy = after.status === "cancelled_by_client" ? "client" : after.status === "cancelled_by_artist" ? "artist" : null;
    if (!cancelledBy)
        return;
    const db = (0, firestore_1.getFirestore)();
    const apptRef = event.data.after.ref;
    // Flash design goes back on the sheet (only if this appointment had claimed it)
    if (after.flashId) {
        const flashRef = db.collection("flashDesigns").doc(after.flashId);
        await db.runTransaction(async (tx) => {
            const f = (await tx.get(flashRef)).data();
            if (f && (f.appointmentId === apptRef.id || f.heldBy === apptRef.id)) {
                tx.update(flashRef, { status: "available", claimedBy: null, appointmentId: null, heldBy: null, heldUntil: null });
            }
        });
    }
    if (!after.depositPaid || !after.stripePaymentIntentId || after.refundStatus)
        return;
    let sessionStart = null;
    if (after.slotId) {
        const slot = (await db.collection("slots").doc(after.slotId).get()).data();
        sessionStart = slot?.startTime?.toDate?.() ?? null;
    }
    const refund = shouldRefundDeposit(cancelledBy, sessionStart, after.cancellationWindowHours, new Date());
    if (!refund) {
        await apptRef.update({ refundStatus: "not_refundable", updatedAt: new Date() });
        return;
    }
    try {
        const stripe = new stripe_1.default(stripeSecretKey.value());
        const r = await stripe.refunds.create({ payment_intent: after.stripePaymentIntentId, reverse_transfer: true, refund_application_fee: true }, { idempotencyKey: `refund-${apptRef.id}` });
        await apptRef.update({ refundStatus: "refunded", refundId: r.id, refundedAt: new Date(), updatedAt: new Date() });
    }
    catch (err) {
        console.error(`[refund] ${apptRef.id} failed:`, err);
        await apptRef.update({ refundStatus: "failed", updatedAt: new Date() });
    }
});
// ─── Helpers ──────────────────────────────────────────────────────────────────
async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) {
        throw new https_1.HttpsError("internal", `HTTP ${res.status} from Google API`);
    }
    return res.json();
}
function mapNearbyResult(r) {
    return {
        placeId: r.place_id,
        name: r.name,
        address: r.vicinity ?? r.formatted_address ?? "",
        latitude: r.geometry.location.lat,
        longitude: r.geometry.location.lng,
        rating: r.rating ?? null,
        userRatingsTotal: r.user_ratings_total ?? null,
    };
}
function mapTextResult(r) {
    return {
        placeId: r.place_id,
        name: r.name,
        address: r.formatted_address ?? r.vicinity ?? "",
        latitude: r.geometry.location.lat,
        longitude: r.geometry.location.lng,
        rating: r.rating ?? null,
        userRatingsTotal: r.user_ratings_total ?? null,
    };
}
// ─── Public profile privacy ───────────────────────────────────────────────────
/**
 * Artist profiles (users/{uid}) are readable by every signed-in user, so they
 * must not hold the login email. New profiles never get one (rules), the app
 * removes it when an artist signs in, and this daily job removes it from any
 * profile still carrying one (e.g. artists who haven't opened the app since).
 */
exports.stripPublicEmails = (0, scheduler_1.onSchedule)("every 24 hours", async () => {
    const db = (0, firestore_1.getFirestore)();
    for (const field of ["email", "integrations.email.address"]) {
        const snap = await db.collection("users").where(field, ">", "").limit(500).get();
        for (let i = 0; i < snap.docs.length; i += 400) {
            const batch = db.batch();
            snap.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, { email: firestore_1.FieldValue.delete(), "integrations.email.address": null }));
            await batch.commit();
        }
        if (snap.size)
            console.log(`[stripPublicEmails] removed ${field} from ${snap.size} profiles`);
    }
});
// ─── Review stats ─────────────────────────────────────────────────────────────
/**
 * Keeps the artist's average rating and review count up to date. This used
 * to be written by the reviewing client's app straight onto the artist
 * profile, which the rules (rightly) refuse: nobody but the server may touch
 * an artist's rating.
 */
exports.onReviewCreated = (0, firestore_2.onDocumentCreated)("reviews/{reviewId}", async (event) => {
    const review = event.data?.data();
    if (!review?.artistId)
        return;
    const rating = Number(review.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5)
        return;
    const db = (0, firestore_1.getFirestore)();
    const artistRef = db.collection("users").doc(review.artistId);
    await db.runTransaction(async (tx) => {
        const artist = (await tx.get(artistRef)).data();
        if (!artist)
            return;
        const count = artist.stats?.reviewCount ?? 0;
        const avg = artist.stats?.averageRating ?? 0;
        const newCount = count + 1;
        const newAvg = (avg * count + rating) / newCount;
        tx.update(artistRef, {
            "stats.averageRating": Math.round(newAvg * 10) / 10,
            "stats.reviewCount": newCount,
        });
    });
});
// ─── Account deletion cleanup ─────────────────────────────────────────────────
/**
 * Runs when a Firebase Auth user is deleted (the in-app "Delete account" flow).
 * App Store guideline 5.1.1(v) and Google Play's data-deletion policy require
 * that deleting an account also deletes the user's personal data.
 *
 * - Deletes everything the user owns (profile, portfolio, slots, trips, likes,
 *   gamification events, CRM records they created, healing diaries, flash
 *   designs, arrival alerts, payout state, uploaded files).
 * - Shared records the other party still needs (appointments, reviews) are
 *   kept but anonymised: name and avatar are scrubbed. Conversations are kept
 *   so the other party keeps their message history.
 *
 * Auth delete triggers only exist in the v1 API, hence functionsV1.
 */
exports.onUserDeleted = functionsV1.auth.user().onDelete(async (user) => {
    const uid = user.uid;
    const db = (0, firestore_1.getFirestore)();
    async function deleteWhere(collection, field) {
        const snap = await db.collection(collection).where(field, "==", uid).get();
        // recursiveDelete also removes subcollections (e.g. clientRecords/media)
        await Promise.all(snap.docs.map((d) => db.recursiveDelete(d.ref)));
    }
    async function anonymiseWhere(collection, field, updates) {
        const snap = await db.collection(collection).where(field, "==", uid).get();
        for (let i = 0; i < snap.docs.length; i += 400) {
            const batch = db.batch();
            snap.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, updates));
            await batch.commit();
        }
    }
    const DELETED = { clientName: "Deleted user", clientAvatarUrl: null };
    await Promise.all([
        db.recursiveDelete(db.collection("users").doc(uid)),
        db.recursiveDelete(db.collection("clientProfiles").doc(uid)),
        db.recursiveDelete(db.collection("_rateLimits").doc(uid)),
        deleteWhere("portfolioPosts", "artistId"),
        deleteWhere("portfolioLikes", "userId"),
        deleteWhere("slots", "artistId"),
        deleteWhere("trips", "artistId"),
        deleteWhere("clientRecords", "artistId"),
        deleteWhere("gamificationEvents", "userId"),
        deleteWhere("healingJournals", "clientId"), // includes the entries subcollection
        deleteWhere("flashDesigns", "artistId"),
        deleteWhere("arrivalAlerts", "clientId"),
        db.recursiveDelete(db.collection("artistPayouts").doc(uid)),
        db.recursiveDelete(db.collection("userSecrets").doc(uid)),
        db.recursiveDelete(db.collection("pushTokens").doc(uid)),
        anonymiseWhere("appointments", "clientId", DELETED),
        anonymiseWhere("reviews", "clientId", DELETED),
        // The client keeps their healing diary if the artist leaves
        anonymiseWhere("healingJournals", "artistId", { artistName: "Deleted artist", artistNote: null }),
    ]);
    // Uploaded files (paths mirror storage.rules)
    const bucket = (0, storage_1.getStorage)().bucket();
    await Promise.all([`avatars/${uid}/`, `portfolio/${uid}/`, `trips/${uid}/`, `clientMedia/${uid}/`, `flash/${uid}/`, `healing/${uid}/`, `appointmentRefs/${uid}/`].map((prefix) => bucket.deleteFiles({ prefix }).catch((err) => {
        console.error(`[onUserDeleted] failed to delete ${prefix}`, err);
    })));
    console.log(`[onUserDeleted] cleaned up data for ${uid}`);
});
// ─── Healed proofs (public, anonymous) ────────────────────────────────────────
//
// When a client agrees that their healed photo can go in the artist's
// portfolio (healing diary, from day 28), the latest diary photo is copied to
// healedProofs/{appointmentId}. That collection is public and holds no client
// identity: just the photo, the day it was taken, placement and description.
// Withdrawing consent, or the diary being deleted (account deletion), removes it.
async function syncHealedProof(appointmentId) {
    const db = (0, firestore_1.getFirestore)();
    const proofRef = db.collection("healedProofs").doc(appointmentId);
    const journal = (await db.collection("healingJournals").doc(appointmentId).get()).data();
    if (!journal || journal.portfolioConsent !== true) {
        await proofRef.delete();
        return;
    }
    const latest = await db.collection("healingJournals").doc(appointmentId)
        .collection("entries").orderBy("day", "desc").limit(1).get();
    const entry = latest.docs[0]?.data();
    if (!entry?.photoUrl) {
        await proofRef.delete();
        return;
    }
    await proofRef.set({
        artistId: journal.artistId,
        photoUrl: entry.photoUrl,
        day: entry.day,
        bodyPlacement: journal.bodyPlacement ?? null,
        tattooDescription: journal.tattooDescription ?? null,
        sharedAt: journal.portfolioConsentAt ?? firestore_1.FieldValue.serverTimestamp(),
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
}
exports.onHealingJournalWritten = (0, firestore_2.onDocumentWritten)("healingJournals/{appointmentId}", async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (before?.portfolioConsent === after?.portfolioConsent && after)
        return;
    await syncHealedProof(event.params.appointmentId);
});
exports.onHealingEntryWritten = (0, firestore_2.onDocumentWritten)("healingJournals/{appointmentId}/entries/{day}", async (event) => {
    await syncHealedProof(event.params.appointmentId);
});
//# sourceMappingURL=index.js.map