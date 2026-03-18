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

import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";

initializeApp();

// ─── Rate limiting ─────────────────────────────────────────────────────────────

const RATE_LIMITS = {
  placesProxy: { maxCalls: 100, windowMs: 60 * 60 * 1000 }, // 100 calls/user/hour
  setRoleClaim: { maxCalls: 10,  windowMs: 60 * 60 * 1000 }, // 10 calls/user/hour
} as const;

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
async function checkRateLimit(uid: string, fn: keyof typeof RATE_LIMITS): Promise<void> {
  const { maxCalls, windowMs } = RATE_LIMITS[fn];
  const ref = getFirestore()
    .collection("_rateLimits")
    .doc(uid)
    .collection("functions")
    .doc(fn);

  const now = Date.now();

  await getFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() ?? {};
    const windowStart: number = data.windowStart ?? 0;
    const count: number = data.count ?? 0;

    if (now - windowStart > windowMs) {
      // New window — reset
      tx.set(ref, { windowStart: now, count: 1 });
    } else if (count >= maxCalls) {
      const retryAfterSec = Math.ceil((windowStart + windowMs - now) / 1000);
      throw new HttpsError(
        "resource-exhausted",
        `Rate limit exceeded. Try again in ${retryAfterSec}s.`
      );
    } else {
      tx.update(ref, { count: FieldValue.increment(1) });
    }
  });
}

// ─── Secrets ──────────────────────────────────────────────────────────────────

/**
 * Store the key via: firebase functions:secrets:set GOOGLE_PLACES_API_KEY
 * For local dev, create functions/.env with GOOGLE_PLACES_API_KEY=...
 */
const googlePlacesKey = defineSecret("GOOGLE_PLACES_API_KEY");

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
export const setRoleClaim = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }
  await checkRateLimit(request.auth.uid, "setRoleClaim");

  const role = request.data?.role as string | undefined;
  if (role !== "artist" && role !== "client") {
    throw new HttpsError("invalid-argument", 'role must be "artist" or "client".');
  }

  const uid = request.auth.uid;
  const claimKey = role === "artist" ? "isArtist" : "isClient";

  // Fetch existing claims so we don't overwrite the other role
  const user = await getAuth().getUser(uid);
  const existing = (user.customClaims ?? {}) as Record<string, unknown>;

  // No-op if already set
  if (existing[claimKey] === true) {
    return { success: true, alreadySet: true };
  }

  await getAuth().setCustomUserClaims(uid, { ...existing, [claimKey]: true });
  return { success: true, alreadySet: false };
});

// ─── placesProxy ──────────────────────────────────────────────────────────────

type PlacesAction =
  | { action: "nearbySearch"; lat: number; lng: number; radiusMeters?: number }
  | { action: "textSearch"; city: string; country: string }
  | { action: "reverseGeocode"; lat: number; lng: number }
  | { action: "geocodeCity"; city: string; country: string }
  | { action: "placeDetails"; placeId: string };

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
export const placesProxy = onCall(
  { secrets: [googlePlacesKey] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Must be signed in.");
    }
    await checkRateLimit(request.auth.uid, "placesProxy");

    const payload = request.data as PlacesAction;
    if (!payload?.action) {
      throw new HttpsError("invalid-argument", "Missing action.");
    }

    const key = googlePlacesKey.value();
    const BASE = "https://maps.googleapis.com/maps/api";

    switch (payload.action) {
      case "nearbySearch": {
        const { lat, lng, radiusMeters = 5000 } = payload;
        const url =
          `${BASE}/place/nearbysearch/json` +
          `?location=${lat},${lng}&radius=${radiusMeters}&keyword=tattoo+shop&key=${key}`;
        const json = await fetchJson(url);
        if (json.status !== "OK" && json.status !== "ZERO_RESULTS") {
          throw new HttpsError("internal", `Places API error: ${json.status}`);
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
          throw new HttpsError("internal", `Places API error: ${json.status}`);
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
        const components: { long_name: string; types: string[] }[] =
          json.results[0].address_components ?? [];
        const get = (type: string) =>
          components.find((c: { types: string[] }) => c.types.includes(type))?.long_name ?? "";
        return {
          city:
            get("locality") ||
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
        const fields =
          "name,formatted_address,geometry,rating,user_ratings_total,formatted_phone_number,website";
        const url =
          `${BASE}/place/details/json?place_id=${placeId}&fields=${fields}&key=${key}`;
        const json = await fetchJson(url);
        if (json.status !== "OK") {
          throw new HttpsError("internal", `Places API error: ${json.status}`);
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
        throw new HttpsError("invalid-argument", "Unknown action.");
    }
  }
);

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpsError("internal", `HTTP ${res.status} from Google API`);
  }
  return res.json();
}

function mapNearbyResult(r: any) {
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

function mapTextResult(r: any) {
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
