/**
 * GOOGLE PLACES SERVICE
 *
 * Uses the Places API (v1 - Nearby Search) to find tattoo shops near a coordinate.
 * Two-step: nearby search returns basic info, place details adds phone/website.
 */

const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ?? "";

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

export async function searchNearbyTattooShops(
  lat: number,
  lng: number,
  radiusMeters = 5000
): Promise<PlaceResult[]> {
  if (!API_KEY || API_KEY === "your_google_places_api_key_here") return [];

  const url =
    `https://maps.googleapis.com/maps/api/place/nearbysearch/json` +
    `?location=${lat},${lng}&radius=${radiusMeters}&keyword=tattoo+shop&key=${API_KEY}`;

  const res = await fetch(url);
  const json = await res.json();

  if (json.status !== "OK" && json.status !== "ZERO_RESULTS") {
    console.warn("[Places] nearbysearch error:", json.status, json.error_message);
    return [];
  }

  return (json.results ?? []).map((r: any) => ({
    placeId: r.place_id,
    name: r.name,
    address: r.vicinity ?? r.formatted_address ?? "",
    latitude: r.geometry.location.lat,
    longitude: r.geometry.location.lng,
    rating: r.rating,
    userRatingsTotal: r.user_ratings_total,
  }));
}

export async function getPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
  if (!API_KEY || API_KEY === "your_google_places_api_key_here") return null;

  const fields = "name,formatted_address,geometry,rating,user_ratings_total,formatted_phone_number,website";
  const url =
    `https://maps.googleapis.com/maps/api/place/details/json` +
    `?place_id=${placeId}&fields=${fields}&key=${API_KEY}`;

  const res = await fetch(url);
  const json = await res.json();

  if (json.status !== "OK") {
    console.warn("[Places] details error:", json.status);
    return null;
  }

  const r = json.result;
  return {
    placeId,
    name: r.name,
    address: r.formatted_address ?? r.vicinity ?? "",
    latitude: r.geometry.location.lat,
    longitude: r.geometry.location.lng,
    rating: r.rating,
    userRatingsTotal: r.user_ratings_total,
    phone: r.formatted_phone_number,
    website: r.website,
  };
}
