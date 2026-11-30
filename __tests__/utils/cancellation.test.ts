import { shouldRefundDeposit, refundDeadline, DEFAULT_CANCELLATION_HOURS } from "@utils/cancellation";

const session = new Date(2026, 11, 10, 15, 0);
const hoursBefore = (h: number) => new Date(session.getTime() - h * 3_600_000);

describe("shouldRefundDeposit", () => {
  it("always refunds when the artist cancels", () => {
    expect(shouldRefundDeposit({ cancelledBy: "artist", sessionStart: session, windowHours: 0, now: hoursBefore(1) })).toBe(true);
  });

  it("refunds a client inside the window and not after it", () => {
    expect(shouldRefundDeposit({ cancelledBy: "client", sessionStart: session, windowHours: 48, now: hoursBefore(49) })).toBe(true);
    expect(shouldRefundDeposit({ cancelledBy: "client", sessionStart: session, windowHours: 48, now: hoursBefore(48) })).toBe(true);
    expect(shouldRefundDeposit({ cancelledBy: "client", sessionStart: session, windowHours: 48, now: hoursBefore(47) })).toBe(false);
  });

  it("defaults to 48 hours when the artist never set a window", () => {
    expect(DEFAULT_CANCELLATION_HOURS).toBe(48);
    expect(shouldRefundDeposit({ cancelledBy: "client", sessionStart: session, windowHours: undefined, now: hoursBefore(47) })).toBe(false);
  });

  it("never refunds a client when the window is 0 (non-refundable)", () => {
    expect(shouldRefundDeposit({ cancelledBy: "client", sessionStart: session, windowHours: 0, now: hoursBefore(500) })).toBe(false);
  });

  it("refunds a client when no date has been agreed yet", () => {
    expect(shouldRefundDeposit({ cancelledBy: "client", sessionStart: null, windowHours: 48 })).toBe(true);
  });
});

describe("refundDeadline", () => {
  it("is the session start minus the window", () => {
    expect(refundDeadline(session, 24)).toEqual(hoursBefore(24));
    expect(refundDeadline(session, 0)).toBeNull();
    expect(refundDeadline(null, 48)).toBeNull();
  });
});
