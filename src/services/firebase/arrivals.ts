/**
 * Arrivals board (concept C): upcoming public guest-spot trips per city,
 * with the travelling artist's details and how many slots are still free.
 */
import { collection, doc, getDocs, query, where, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./config";
import { getArtistProfile, getPublicTrips } from "./firestore";
import { SlotStatus, type ArtistProfile, type Trip, type TattooStyle } from "@/types/models";
import { upcoming } from "@utils/arrivals";
import { cityKey } from "@utils/flash";

export interface ArrivalRow {
  trip: Trip;
  artist: ArtistProfile;
  free: number;
  total: number;
}

export interface BoardCity {
  key: string;
  name: string;
  count: number;
}

async function slotCounts(tripId: string): Promise<{ free: number; total: number }> {
  const snap = await getDocs(query(collection(db, "slots"), where("tripId", "==", tripId)));
  const now = Date.now();
  let free = 0;
  let total = 0;
  for (const d of snap.docs) {
    const s = d.data();
    const start = s.startTime?.toDate?.() ?? new Date(s.startTime);
    if (start.getTime() < now || s.status === SlotStatus.BLOCKED) continue;
    total += 1;
    if (s.status === SlotStatus.AVAILABLE) free += 1;
  }
  return { free, total };
}

/** All upcoming public trips, grouped by destination city key. */
export async function getUpcomingTrips(now = new Date()): Promise<Trip[]> {
  const trips = await getPublicTrips();
  return upcoming(
    trips.map((t) => ({ ...t, startDate: new Date(t.startDate), endDate: new Date(t.endDate) })),
    now
  );
}

export function boardCities(trips: Trip[]): BoardCity[] {
  const byKey = new Map<string, BoardCity>();
  for (const t of trips) {
    const key = cityKey(t.destinationCity);
    const c = byKey.get(key) ?? { key, name: t.destinationCity.trim(), count: 0 };
    c.count += 1;
    byKey.set(key, c);
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count);
}

/** Board rows for a set of trips (artist + free slots). Hidden artists are skipped. */
export async function getArrivalRows(trips: Trip[]): Promise<ArrivalRow[]> {
  const artists = new Map<string, Promise<ArtistProfile | null>>();
  const rows = await Promise.all(
    trips.map(async (trip) => {
      if (!artists.has(trip.artistId)) {
        artists.set(trip.artistId, getArtistProfile(trip.artistId).catch(() => null));
      }
      const [artist, counts] = await Promise.all([artists.get(trip.artistId)!, slotCounts(trip.id)]);
      return artist ? { trip, artist, ...counts } : null;
    })
  );
  return rows.filter((r): r is ArrivalRow => r !== null);
}

// ─── "Tell me when" alerts ──────────────────────────────────────────────────

function alertId(clientId: string, key: string, style: TattooStyle): string {
  return `${clientId}_${key}_${style}`;
}

export async function getMyArrivalAlerts(clientId: string): Promise<{ cityKey: string; style: TattooStyle }[]> {
  const snap = await getDocs(query(collection(db, "arrivalAlerts"), where("clientId", "==", clientId)));
  return snap.docs.map((d) => d.data() as { cityKey: string; style: TattooStyle });
}

export async function setArrivalAlert(
  clientId: string,
  city: { key: string; name: string },
  style: TattooStyle,
  on: boolean
): Promise<void> {
  const ref = doc(db, "arrivalAlerts", alertId(clientId, city.key, style));
  if (on) {
    await setDoc(ref, { clientId, cityKey: city.key, city: city.name, style, createdAt: serverTimestamp() });
  } else {
    await deleteDoc(ref);
  }
}
