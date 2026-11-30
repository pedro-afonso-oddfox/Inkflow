/**
 * Weekly flash drop helpers (concept B).
 *
 * Every week each city gets a fresh "sheet" of flash designs. Each design is
 * tattooed once: the first client to pay the deposit claims it. While a
 * client is paying, the design is held for HOLD_MINUTES.
 *
 * The same rules are mirrored in functions/src/index.ts (claimFlash).
 */

export const MAX_FLASH_PER_WEEK = 6;
export const HOLD_MINUTES = 15;

export type FlashStatus = "available" | "held" | "claimed";

/** ISO-8601 week of a date (weeks start Monday; week 1 holds the first Thursday). */
export function isoWeek(date: Date): { year: number; week: number; id: string } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7; // Sunday → 7
  d.setUTCDate(d.getUTCDate() + 4 - day); // Thursday of this week
  const year = d.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { year, week, id: `${year}-W${String(week).padStart(2, "0")}` };
}

/** Monday 00:00 of next week (local time): when the current sheet closes. */
export function sheetClosesAt(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay() || 7;
  d.setDate(d.getDate() + (8 - day));
  return d;
}

/** "Lisboa", " lisboa ", "LISBOA" → "lisboa"; "Évora" → "evora". */
export function cityKey(city: string): string {
  return city.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

/** True if a client can start claiming this design now. */
export function isClaimable(
  d: { status: FlashStatus; heldUntil?: Date | null },
  now: Date = new Date()
): boolean {
  if (d.status === "available") return true;
  if (d.status === "held") return !d.heldUntil || d.heldUntil.getTime() <= now.getTime();
  return false;
}
