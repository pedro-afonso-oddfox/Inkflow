/**
 * HEALING DIARY — pure logic
 *
 * After a session is marked COMPLETED the client gets a 28-day healing diary.
 * These helpers turn the completion date into a day number, a healing stage
 * and the aftercare checklist for that stage. They hold no state so they are
 * easy to test; the screen and Firestore code live elsewhere.
 *
 * The aftercare text is general guidance, not medical advice; the artist's own
 * instructions win, and the diary tells the client to contact the artist or a
 * doctor if something looks wrong.
 */

export const HEALING_DAYS = 28;

export type HealingStage = "inflammation" | "peeling" | "newSkin" | "healed";

export const HEALING_STAGES: HealingStage[] = ["inflammation", "peeling", "newSkin", "healed"];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Day 1 is the day of the session. Never below 1. */
export function healingDay(completedAt: Date, now: Date = new Date()): number {
  const start = Date.UTC(completedAt.getFullYear(), completedAt.getMonth(), completedAt.getDate());
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.floor((today - start) / MS_PER_DAY) + 1);
}

/** Typical stages: days 1–3 swelling, 4–14 peeling, 15–27 new skin, 28+ healed. */
export function healingStage(day: number): HealingStage {
  if (day <= 3) return "inflammation";
  if (day <= 14) return "peeling";
  if (day < HEALING_DAYS) return "newSkin";
  return "healed";
}

/** Share of the 28 days done, 0–1, for the progress bar. */
export function healingProgress(day: number): number {
  return Math.min(1, Math.max(0, day / HEALING_DAYS));
}

/** i18n keys under healing.tasks.<stage>.* for today's checklist. */
export const STAGE_TASK_KEYS: Record<HealingStage, string[]> = {
  inflammation: ["wash", "thinLayer", "noSoaking"],
  peeling: ["wash", "moisturise", "noScratching"],
  newSkin: ["moisturise", "sunscreen"],
  healed: ["sunscreen", "healedPhoto"],
};

/** Days on which the diary asks for a photo (shown as the strip of slots). */
export const PHOTO_DAYS = [1, 3, 7, 14, 21, 28];

/** The client may offer the healed photo to the artist's portfolio from day 28. */
export function canOfferToPortfolio(day: number): boolean {
  return day >= HEALING_DAYS;
}
