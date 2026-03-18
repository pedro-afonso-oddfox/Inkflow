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

export async function searchTattooShopsInCity(
  city: string,
  country: string
): Promise<PlaceResult[]> {
  if (!API_KEY || API_KEY === "your_google_places_api_key_here") return [];

  const query = encodeURIComponent(`tattoo shop in ${city}, ${country}`);
  const url =
    `https://maps.googleapis.com/maps/api/place/textsearch/json` +
    `?query=${query}&key=${API_KEY}`;

  const res = await fetch(url);
  const json = await res.json();

  if (json.status !== "OK" && json.status !== "ZERO_RESULTS") {
    console.warn("[Places] textsearch error:", json.status, json.error_message);
    return [];
  }

  return (json.results ?? []).map((r: any) => ({
    placeId: r.place_id,
    name: r.name,
    address: r.formatted_address ?? r.vicinity ?? "",
    latitude: r.geometry.location.lat,
    longitude: r.geometry.location.lng,
    rating: r.rating,
    userRatingsTotal: r.user_ratings_total,
  }));
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ city: string; country: string } | null> {
  if (!API_KEY || API_KEY === "your_google_places_api_key_here") return null;

  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${API_KEY}`;

  const res = await fetch(url);
  const json = await res.json();

  if (json.status !== "OK" || !json.results?.length) return null;

  // Walk the address_components of the first result to extract city + country
  const components: { long_name: string; types: string[] }[] =
    json.results[0].address_components ?? [];

  const get = (type: string) =>
    components.find((c) => c.types.includes(type))?.long_name ?? "";

  const city =
    get("locality") ||
    get("administrative_area_level_2") ||
    get("administrative_area_level_1");
  const country = get("country");

  if (!city || !country) return null;
  return { city, country };
}

export async function geocodeCity(
  city: string,
  country: string
): Promise<{ latitude: number; longitude: number } | null> {
  if (!API_KEY || API_KEY === "your_google_places_api_key_here") return null;

  const address = encodeURIComponent(`${city}, ${country}`);
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${address}&key=${API_KEY}`;

  const res = await fetch(url);
  const json = await res.json();

  if (json.status !== "OK" || !json.results?.length) return null;

  const loc = json.results[0].geometry.location;
  return { latitude: loc.lat, longitude: loc.lng };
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
