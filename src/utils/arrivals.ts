/**
 * Arrivals board helpers (concept C): guest-spot trips shown like an airport
 * arrivals board for a city.
 */

export type SlotBadge = "last" | "free" | "full" | "soon";

/**
 * What the "slots" column says:
 *   no slots published yet → "soon"; none free → "full";
 *   exactly one free → "last"; otherwise → "free" (with the count).
 */
export function slotBadge(free: number, total: number): SlotBadge {
  if (total === 0) return "soon";
  if (free <= 0) return "full";
  if (free === 1) return "last";
  return "free";
}

/** "04 DEZ" / "04 DEC" — day and short month, upper case, no dot. */
export function boardDate(date: Date, language: string): string {
  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const day = String(date.getDate()).padStart(2, "0");
  const month = date.toLocaleDateString(locale, { month: "short" }).replace(".", "").toUpperCase();
  return `${day} ${month.slice(0, 3)}`;
}

/** "Kenji Arai" → "K. ARAI"; "Rita" → "RITA". */
export function boardName(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return (parts[0] ?? "").toUpperCase();
  return `${parts[0][0]}. ${parts[parts.length - 1]}`.toUpperCase();
}

/** Trips that haven't ended, soonest first, limited to the next `days`. */
export function upcoming<T extends { startDate: Date; endDate: Date }>(
  trips: T[],
  now: Date,
  days = 90
): T[] {
  const horizon = now.getTime() + days * 86_400_000;
  return trips
    .filter((t) => t.endDate.getTime() >= now.getTime() && t.startDate.getTime() <= horizon)
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
}
