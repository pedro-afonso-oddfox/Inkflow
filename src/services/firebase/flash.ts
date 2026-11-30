/**
 * Weekly flash drop (concept B): Firestore reads/writes for flashDesigns.
 * Claims go through the claimFlash Cloud Function so two clients can never
 * claim the same design.
 */
import {
  collection, doc, query, where, onSnapshot, getDocs, setDoc, deleteDoc, serverTimestamp,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./config";
import { normalizeDoc } from "./firestore";
import type { ArtistProfile, FlashDesign } from "@/types/models";
import { cityKey, isoWeek } from "@utils/flash";
import { nanoid } from "@utils/nanoid";

const COL = "flashDesigns";

function sortSheet(list: FlashDesign[]): FlashDesign[] {
  return list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

/** Live sheet for one city and week. */
export function subscribeFlashSheet(
  key: string,
  weekId: string,
  onChange: (designs: FlashDesign[]) => void
): () => void {
  const q = query(collection(db, COL), where("weekId", "==", weekId), where("cityKey", "==", key));
  return onSnapshot(q, (snap) =>
    onChange(sortSheet(snap.docs.map((d) => normalizeDoc<FlashDesign>(d.id, d.data()))))
  );
}

/** Cities that have a sheet this week, with how many designs each has. */
export async function getFlashCities(weekId: string): Promise<{ key: string; name: string; count: number }[]> {
  const snap = await getDocs(query(collection(db, COL), where("weekId", "==", weekId)));
  const byKey = new Map<string, { key: string; name: string; count: number }>();
  for (const d of snap.docs) {
    const { cityKey: key, city } = d.data() as FlashDesign;
    const entry = byKey.get(key) ?? { key, name: city, count: 0 };
    entry.count += 1;
    byKey.set(key, entry);
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count);
}

/** The artist's own designs for a week. */
export function subscribeArtistFlash(
  artistId: string,
  weekId: string,
  onChange: (designs: FlashDesign[]) => void
): () => void {
  const q = query(collection(db, COL), where("artistId", "==", artistId), where("weekId", "==", weekId));
  return onSnapshot(q, (snap) =>
    onChange(sortSheet(snap.docs.map((d) => normalizeDoc<FlashDesign>(d.id, d.data()))))
  );
}

export function newFlashId(): string {
  return nanoid();
}

export async function createFlashDesign(
  id: string,
  artist: ArtistProfile,
  input: { imageUrl: string; title: string; sizeCm: number; price: number; deposit: number }
): Promise<void> {
  await setDoc(doc(db, COL, id), {
    artistId: artist.id,
    artistName: artist.displayName,
    artistAvatarUrl: artist.avatarUrl ?? null,
    city: artist.baseCity.trim(),
    cityKey: cityKey(artist.baseCity),
    weekId: isoWeek(new Date()).id,
    imageUrl: input.imageUrl,
    title: input.title.trim(),
    sizeCm: input.sizeCm,
    price: input.price,
    deposit: input.deposit,
    currency: artist.currency ?? "EUR",
    status: "available",
    heldBy: null,
    heldUntil: null,
    claimedBy: null,
    appointmentId: null,
    createdAt: serverTimestamp(),
  });
}

/** Only allowed while nobody has claimed or is paying for it (enforced in rules). */
export async function deleteFlashDesign(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

/** Holds the design and creates the appointment; returns its id for payment. */
export async function claimFlash(flashId: string, bodyPlacement: string): Promise<string> {
  const fn = httpsCallable<{ flashId: string; bodyPlacement: string }, { appointmentId: string }>(
    functions,
    "claimFlash"
  );
  return (await fn({ flashId, bodyPlacement })).data.appointmentId;
}
