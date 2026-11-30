/**
 * Deposit cancellation policy.
 *
 * Each artist picks how many hours before the session a client can still
 * cancel with a full refund (default 48 h; 0 = deposit never refundable when
 * the client cancels). The window is copied onto the appointment when the
 * deposit is paid, so later changes don't affect existing bookings.
 * When the artist cancels, the client always gets the full deposit back.
 *
 * Mirrored server-side in functions/src/index.ts (shouldRefundDeposit).
 */

export const DEFAULT_CANCELLATION_HOURS = 48;
export const CANCELLATION_WINDOW_OPTIONS = [0, 24, 48, 72, 168] as const;

export type CancelledBy = "client" | "artist";

/** Last moment a client can cancel with a refund, or null if there's no deadline. */
export function refundDeadline(sessionStart: Date | null | undefined, windowHours: number): Date | null {
  if (!sessionStart || windowHours <= 0) return null;
  return new Date(sessionStart.getTime() - windowHours * 3_600_000);
}

export function shouldRefundDeposit(args: {
  cancelledBy: CancelledBy;
  sessionStart: Date | null | undefined;
  windowHours: number | null | undefined;
  now?: Date;
}): boolean {
  if (args.cancelledBy === "artist") return true;
  const hours = args.windowHours ?? DEFAULT_CANCELLATION_HOURS;
  if (hours <= 0) return false;
  // No date agreed yet (e.g. a flash claim): nothing to protect, refund.
  if (!args.sessionStart) return true;
  const deadline = refundDeadline(args.sessionStart, hours)!;
  return (args.now ?? new Date()).getTime() <= deadline.getTime();
}

export interface PolicyTimeline {
  /** Free-cancellation deadline, or null when the deposit is never refundable. */
  deadline: Date | null;
  /** Share of the time from now to the session that is still free to cancel (0–1). */
  freeFraction: number;
  /** free: refund still possible; locked: window has passed; none: no free window. */
  state: "free" | "locked" | "none";
}

/**
 * What the booking screen draws as a bar from today to the session: the green
 * part is when cancelling still refunds the deposit, the rest is when it doesn't.
 * Null when there is no future session date to draw against.
 */
export function policyTimeline(args: {
  sessionStart: Date | null | undefined;
  windowHours: number | null | undefined;
  now?: Date;
}): PolicyTimeline | null {
  const now = (args.now ?? new Date()).getTime();
  if (!args.sessionStart || args.sessionStart.getTime() <= now) return null;
  const hours = args.windowHours ?? DEFAULT_CANCELLATION_HOURS;
  if (hours <= 0) return { deadline: null, freeFraction: 0, state: "none" };
  const deadline = refundDeadline(args.sessionStart, hours)!;
  if (deadline.getTime() <= now) return { deadline, freeFraction: 0, state: "locked" };
  const freeFraction = (deadline.getTime() - now) / (args.sessionStart.getTime() - now);
  return { deadline, freeFraction, state: "free" };
}
