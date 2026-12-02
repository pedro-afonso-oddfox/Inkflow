/**
 * GOOGLE PLACES SERVICE
 *
 * All Google Places / Geocoding API calls are routed through the `placesProxy`
 * Cloud Function so the API key never leaves Google's servers. The key is
 * stored in Google Secret Manager — it is not in the app binary or .env files.
 *
 * The proxy requires the caller to be authenticated, which also means
 * anonymous users cannot drain the quota.
 */

import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase/config";

export interface PlaceResult {
  placeId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  rating?: number;
  userRatingsTotal?: number;
}

export interface PlaceDetails extends PlaceResult {
  phone?: string;
  website?: string;
}

// Typed callable — one function handles all actions
const placesProxy = httpsCallable<Record<string, unknown>, any>(
  functions,
  "placesProxy"
);

// ─── Small in-memory cache ────────────────────────────────────────────────────
// Panning the map back and forth used to call the proxy every time. Shops do
// not move, so results are kept for 15 minutes per ~1 km map cell.
const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_MAX = 40;
const cache = new Map<string, { at: number; value: unknown }>();

function cached<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function remember<T>(key: string, value: T): T {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Test helper. */
export function clearPlacesCache() {
  cache.clear();
}

export async function searchNearbyTattooShops(
  lat: number,
  lng: number,
  radiusMeters = 5000
): Promise<PlaceResult[]> {
  // ~1.1 km cells; radius bucketed to the nearest km
  const key = `nearby:${lat.toFixed(2)}:${lng.toFixed(2)}:${Math.ceil(radiusMeters / 1000)}`;
  const hit = cached<PlaceResult[]>(key);
  if (hit) return hit;
  try {
    const { data } = await placesProxy({ action: "nearbySearch", lat, lng, radiusMeters });
    return remember(key, (data.results ?? []) as PlaceResult[]);
  } catch {
    return [];
  }
}

export async function searchTattooShopsInCity(
  city: string,
  country: string
): Promise<PlaceResult[]> {
  try {
    const { data } = await placesProxy({ action: "textSearch", city, country });
    return data.results ?? [];
  } catch {
    return [];
  }
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ city: string; country: string } | null> {
  try {
    const { data } = await placesProxy({ action: "reverseGeocode", lat, lng });
    if (!data.city || !data.country) return null;
    return { city: data.city, country: data.country };
  } catch {
    return null;
  }
}

export async function geocodeCity(
  city: string,
  country: string
): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const { data } = await placesProxy({ action: "geocodeCity", city, country });
    if (data.latitude == null || data.longitude == null) return null;
    return { latitude: data.latitude, longitude: data.longitude };
  } catch {
    return null;
  }
}

export async function getPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
  const key = `details:${placeId}`;
  const hit = cached<PlaceDetails>(key);
  if (hit) return hit;
  try {
    const { data } = await placesProxy({ action: "placeDetails", placeId });
    return remember<PlaceDetails>(key, {
      placeId: data.placeId,
      name: data.name,
      address: data.address,
      latitude: data.latitude,
      longitude: data.longitude,
      rating: data.rating ?? undefined,
      userRatingsTotal: data.userRatingsTotal ?? undefined,
      phone: data.phone ?? undefined,
      website: data.website ?? undefined,
    });
  } catch {
    return null;
  }
}
