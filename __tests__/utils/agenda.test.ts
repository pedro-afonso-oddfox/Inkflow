import { buildWeek, laterSessions } from "@utils/agenda";

const now = new Date(2026, 10, 30, 9, 0); // Mon 30 Nov 2026, 09:00 local
const at = (d: number, h: number) => new Date(2026, 10, d, h, 0);
const session = (id: string, start: Date) => ({ id, start, end: null, client: "Ana", title: "Rosa", paid: true });

describe("agenda", () => {
  it("lays out seven days starting today", () => {
    const w = buildWeek(now, [], []);
    expect(w).toHaveLength(7);
    expect(w[0].isToday).toBe(true);
    expect(w[6].date).toEqual(new Date(2026, 11, 6));
  });

  it("puts sessions and free slots on their day, in time order", () => {
    const w = buildWeek(now, [session("b", at(32, 16)), session("a", at(32, 10)), session("x", at(29, 10))], [{ id: "f", start: at(30, 18), end: null }]);
    expect(w[0].free.map((f) => f.id)).toEqual(["f"]);
    expect(w[2].sessions.map((s) => s.id)).toEqual(["a", "b"]); // 2 Dec
    expect(w.flatMap((d) => d.sessions).map((s) => s.id)).not.toContain("x");
  });

  it("lists sessions beyond the week separately", () => {
    expect(laterSessions(now, [session("soon", at(31, 10)), session("late", new Date(2026, 11, 9, 14))]).map((s) => s.id)).toEqual(["late"]);
  });
});
