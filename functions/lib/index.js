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
exports.onAppointmentConfirmed = exports.exchangeGoogleCalendarCode = exports.placesProxy = exports.setRoleClaim = void 0;
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const firestore_2 = require("firebase-functions/v2/firestore");
const params_1 = require("firebase-functions/params");
(0, app_1.initializeApp)();
// ─── Rate limiting ─────────────────────────────────────────────────────────────
const RATE_LIMITS = {
    placesProxy: { maxCalls: 100, windowMs: 60 * 60 * 1000 }, // 100 calls/user/hour
    setRoleClaim: { maxCalls: 10, windowMs: 60 * 60 * 1000 }, // 10 calls/user/hour
};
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
exports.setRoleClaim = (0, https_1.onCall)(async (request) => {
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
exports.placesProxy = (0, https_1.onCall)({ secrets: [googlePlacesKey] }, async (request) => {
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
    switch (payload.action) {
        case "nearbySearch": {
            const { lat, lng, radiusMeters = 5000 } = payload;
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
            const { city, country } = payload;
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
            const { lat, lng } = payload;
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
            const { city, country } = payload;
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
            const { placeId } = payload;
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
exports.exchangeGoogleCalendarCode = (0, https_1.onCall)({ secrets: [googleCalendarClientId, googleCalendarSecret] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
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
        const err = await res.text();
        throw new https_1.HttpsError("internal", `Token exchange failed: ${err}`);
    }
    const tokens = await res.json();
    // Persist tokens on the artist profile (Admin SDK bypasses Firestore rules)
    const db = (0, firestore_1.getFirestore)();
    await db.collection("users").doc(request.auth.uid).update({
        "integrations.googleCalendar.connected": true,
        "integrations.googleCalendar.accessToken": tokens.access_token,
        "integrations.googleCalendar.refreshToken": tokens.refresh_token ?? null,
        "integrations.googleCalendar.connectedAt": new Date(),
        "integrations.googleCalendar.calendarId": "primary",
    });
    return { success: true };
});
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
    if (!gcal?.connected || !gcal?.accessToken)
        return; // Calendar not connected
    // Fetch the slot for start/end times
    const slotSnap = await db.collection("slots").doc(slotId).get();
    const slot = slotSnap.data();
    if (!slot)
        return;
    const startTime = slot.startTime?.toDate?.() ?? new Date(slot.startTime);
    const endTime = slot.endTime?.toDate?.() ?? new Date(slot.endTime);
    // Get a valid access token (refresh if needed)
    let accessToken = gcal.accessToken;
    try {
        accessToken = await getValidAccessToken(gcal.accessToken, gcal.refreshToken, artistId, googleCalendarClientId.value(), googleCalendarSecret.value());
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
    const checkRes = await fetch("https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=" + currentToken);
    if (checkRes.ok)
        return currentToken; // Still valid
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
    // Persist the fresh token
    await (0, firestore_1.getFirestore)()
        .collection("users")
        .doc(artistId)
        .update({ "integrations.googleCalendar.accessToken": tokens.access_token });
    return tokens.access_token;
}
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
//# sourceMappingURL=index.js.map