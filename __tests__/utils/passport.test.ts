import { doneTattoos, plannedTattoos, byZone, stampsFor, stampTilt, passportNumber, daysUntil } from "@utils/passport";
import { policyTimeline } from "@utils/cancellation";
import { AppointmentStatus } from "@/types/models";

const d = (s: string) => new Date(s);
const appt = (id: string, artistId: string, status: string, bodyPlacement: string, completedAt: string | null) => ({
  id, artistId, status: status as AppointmentStatus, bodyPlacement, completedAt: completedAt ? d(completedAt) : null, createdAt: d("2026-01-01"),
});

const appts = [
  appt("a", "rita", "completed", "Antebraço", "2026-03-01"),
  appt("b", "tiago", "completed", "Clavícula", "2026-06-01"),
  appt("c", "rita", "completed", "Pulso", "2026-09-01"),
  appt("d", "rita", "deposit_paid", "Tornozelo", null),
  appt("e", "lea", "cancelled_by_client", "Costas", null),
];

describe("passport", () => {
  it("lists done tattoos newest first and planned ones separately", () => {
    expect(doneTattoos(appts).map((a) => a.id)).toEqual(["c", "b", "a"]);
    expect(plannedTattoos(appts).map((a) => a.id)).toEqual(["d"]);
  });

  it("groups tattoos by body zone", () => {
    const z = byZone(doneTattoos(appts));
    expect(z.get("arm")?.map((a) => a.id)).toEqual(["c", "a"]);
    expect(z.get("torso")?.map((a) => a.id)).toEqual(["b"]);
    expect(z.has("leg")).toBe(false);
  });

  it("gives one stamp per artist, dated on the first session", () => {
    const s = stampsFor(doneTattoos(appts));
    expect(s.map((x) => [x.artistId, x.count])).toEqual([["rita", 2], ["tiago", 1]]);
    expect(s[0].firstAt).toEqual(d("2026-03-01"));
  });

  it("tilts stamps the same way every time, within ±8°", () => {
    expect(stampTilt("rita")).toBe(stampTilt("rita"));
    for (const id of ["a", "rita", "tiago", "x9"]) expect(Math.abs(stampTilt(id))).toBeLessThanOrEqual(8);
  });

  it("makes an 8-character passport number", () => {
    expect(passportNumber("6QahFYXC6ugJN3aA")).toBe("6QAHFYXC");
    expect(passportNumber("ab")).toBe("AB000000");
  });

  it("counts calendar days to a session", () => {
    expect(daysUntil(d("2026-12-09T14:00:00"), d("2026-11-30T23:00:00"))).toBe(9);
  });
});

describe("policyTimeline", () => {
  const now = d("2026-12-01T12:00:00Z");
  const start = d("2026-12-09T12:00:00Z"); // 8 days ahead
  it("marks the free part of the wait before the deadline", () => {
    const p = policyTimeline({ sessionStart: start, windowHours: 48, now })!;
    expect(p.state).toBe("free");
    expect(p.deadline).toEqual(d("2026-12-07T12:00:00Z"));
    expect(p.freeFraction).toBeCloseTo(6 / 8);
  });
  it("is locked once the deadline has passed", () => {
    expect(policyTimeline({ sessionStart: start, windowHours: 240, now })!.state).toBe("locked");
  });
  it("has no free part when the artist offers no window", () => {
    expect(policyTimeline({ sessionStart: start, windowHours: 0, now })).toEqual({ deadline: null, freeFraction: 0, state: "none" });
  });
  it("draws nothing without a future session", () => {
    expect(policyTimeline({ sessionStart: null, windowHours: 48, now })).toBeNull();
    expect(policyTimeline({ sessionStart: d("2026-11-01"), windowHours: 48, now })).toBeNull();
  });
});
