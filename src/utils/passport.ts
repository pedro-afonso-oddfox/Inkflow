/**
 * Tattoo passport (client profile): the tattoos you've had done, where they
 * sit on your body, and a stamp for every artist you've been tattooed by.
 */

import { AppointmentStatus } from "@/types/models";
import { zoneForPlacement, BodyZone } from "./bodyZones";

interface ApptLike {
  id: string;
  artistId: string;
  status: AppointmentStatus | string;
  bodyPlacement: string;
  completedAt: Date | null;
  createdAt: Date;
}

/** Done tattoos, newest first. */
export function doneTattoos<T extends ApptLike>(appts: T[]): T[] {
  return appts
    .filter((a) => a.status === AppointmentStatus.COMPLETED)
    .sort((a, b) => (b.completedAt ?? b.createdAt).getTime() - (a.completedAt ?? a.createdAt).getTime());
}

/** Bookings still ahead (requested, confirmed or paid). */
export function plannedTattoos<T extends ApptLike>(appts: T[]): T[] {
  const live: string[] = [AppointmentStatus.REQUESTED, AppointmentStatus.CONFIRMED, AppointmentStatus.DEPOSIT_PAID];
  return appts.filter((a) => live.includes(a.status));
}

/** Group by body zone; tattoos whose placement we can't place are left out. */
export function byZone<T extends ApptLike>(appts: T[]): Map<BodyZone, T[]> {
  const m = new Map<BodyZone, T[]>();
  for (const a of appts) {
    const z = zoneForPlacement(a.bodyPlacement);
    if (z) m.set(z, [...(m.get(z) ?? []), a]);
  }
  return m;
}

export interface Stamp {
  artistId: string;
  /** First session with this artist (a passport stamp is dated on entry). */
  firstAt: Date;
  count: number;
}

/** One stamp per artist, oldest first, like pages filling up. */
export function stampsFor(done: ApptLike[]): Stamp[] {
  const m = new Map<string, Stamp>();
  for (const a of done) {
    const at = a.completedAt ?? a.createdAt;
    const s = m.get(a.artistId);
    if (!s) m.set(a.artistId, { artistId: a.artistId, firstAt: at, count: 1 });
    else { s.count += 1; if (at < s.firstAt) s.firstAt = at; }
  }
  return [...m.values()].sort((a, b) => a.firstAt.getTime() - b.firstAt.getTime());
}

/** A stamp's tilt in degrees, stable per id so it doesn't wobble between renders. */
export function stampTilt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return (Math.abs(h) % 17) - 8;
}

/** Passport number shown on the data page: derived from the user id. */
export function passportNumber(userId: string): string {
  return userId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase().padEnd(8, "0");
}

/** Whole calendar days from now to the session (0 = today). */
export function daysUntil(start: Date, now: Date = new Date()): number {
  const day = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  return Math.round((day(start) - day(now)) / 86_400_000);
}
