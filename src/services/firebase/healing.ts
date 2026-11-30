/**
 * HEALING DIARY — Firestore access
 *
 * healingJournals/{appointmentId}            the diary (see HealingJournal)
 * healingJournals/{appointmentId}/entries/{day}   one photo per day
 *
 * Access is enforced in firestore.rules: the client creates the diary for
 * their own completed appointment and adds photos; the artist reads it and may
 * only write artistNote; only the client sets portfolioConsent.
 */

import { doc, getDoc, getDocs, setDoc, updateDoc, collection, query, where, limit, orderBy, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db } from "./config";
import { normalizeDoc } from "./firestore";
import { AppointmentRequest, HealedProof, HealingEntry, HealingJournal } from "@/types/models";

const journalRef = (appointmentId: string) => doc(db, "healingJournals", appointmentId);

/** Returns the diary, creating it on first open by the client. */
export async function ensureHealingJournal(
  appt: AppointmentRequest,
  artistName: string
): Promise<HealingJournal> {
  const ref = journalRef(appt.id);
  const snap = await getDoc(ref);
  if (snap.exists()) return normalizeDoc<HealingJournal>(snap.id, snap.data());

  const startedAt = appt.completedAt ?? new Date();
  await setDoc(ref, {
    appointmentId: appt.id,
    artistId: appt.artistId,
    clientId: appt.clientId,
    clientName: appt.clientName,
    artistName,
    tattooDescription: appt.tattooDescription ?? "",
    bodyPlacement: appt.bodyPlacement ?? "",
    startedAt,
    artistNote: null,
    artistNoteAt: null,
    portfolioConsent: null,
    portfolioConsentAt: null,
    createdAt: serverTimestamp(),
  });
  const created = await getDoc(ref);
  return normalizeDoc<HealingJournal>(created.id, created.data() ?? {});
}

export function subscribeHealingJournal(
  appointmentId: string,
  onChange: (journal: HealingJournal | null) => void
): () => void {
  return onSnapshot(journalRef(appointmentId), (snap) =>
    onChange(snap.exists() ? normalizeDoc<HealingJournal>(snap.id, snap.data()) : null)
  );
}

export function subscribeHealingEntries(
  appointmentId: string,
  onChange: (entries: HealingEntry[]) => void
): () => void {
  const q = query(collection(db, "healingJournals", appointmentId, "entries"), orderBy("day", "asc"));
  return onSnapshot(q, (snap) => onChange(snap.docs.map((d) => normalizeDoc<HealingEntry>(d.id, d.data()))));
}

/** Saves today's photo; a second photo on the same day replaces the first. */
export async function saveHealingPhoto(appointmentId: string, day: number, photoUrl: string): Promise<void> {
  await setDoc(doc(db, "healingJournals", appointmentId, "entries", String(day)), {
    day,
    photoUrl,
    createdAt: serverTimestamp(),
  });
}

export async function setHealingArtistNote(appointmentId: string, note: string): Promise<void> {
  await updateDoc(journalRef(appointmentId), {
    artistNote: note.trim().slice(0, 500),
    artistNoteAt: serverTimestamp(),
  });
}

export async function setHealingPortfolioConsent(appointmentId: string, consent: boolean): Promise<void> {
  await updateDoc(journalRef(appointmentId), {
    portfolioConsent: consent,
    portfolioConsentAt: serverTimestamp(),
  });
}

/** Healed photos clients shared for this artist's public profile, newest first. */
export async function getHealedProofs(artistId: string): Promise<HealedProof[]> {
  const snap = await getDocs(query(collection(db, "healedProofs"), where("artistId", "==", artistId), limit(60)));
  return snap.docs
    .map((d) => normalizeDoc<HealedProof>(d.id, d.data()))
    .sort((a, b) => new Date(b.sharedAt).getTime() - new Date(a.sharedAt).getTime());
}
