import { slotBadge, boardDate, boardName, upcoming } from "@utils/arrivals";

describe("slotBadge", () => {
  it.each([
    [0, 0, "soon"],
    [0, 4, "full"],
    [1, 4, "last"],
    [3, 4, "free"],
  ])("free %i of %i → %s", (free, total, badge) => {
    expect(slotBadge(free, total)).toBe(badge);
  });
});

describe("boardDate", () => {
  it("formats day and month like a departures board", () => {
    expect(boardDate(new Date(2026, 11, 4), "pt")).toBe("04 DEZ");
    expect(boardDate(new Date(2026, 11, 4), "en")).toBe("04 DEC");
    expect(boardDate(new Date(2027, 0, 7), "pt")).toBe("07 JAN");
  });
});

describe("boardName", () => {
  it("abbreviates first names", () => {
    expect(boardName("Kenji Arai")).toBe("K. ARAI");
    expect(boardName("  Ana Maria  Costa ")).toBe("A. COSTA");
    expect(boardName("Rita")).toBe("RITA");
    expect(boardName("")).toBe("");
  });
});

describe("upcoming", () => {
  const now = new Date(2026, 10, 30);
  const trip = (s: [number, number], e: [number, number]) => ({
    startDate: new Date(2026, s[0], s[1]),
    endDate: new Date(2026, e[0], e[1]),
  });
  it("drops finished and far-off trips and sorts by start", () => {
    const past = trip([10, 1], [10, 5]);
    const ongoing = trip([10, 28], [11, 2]);
    const soon = trip([11, 10], [11, 12]);
    const far = { startDate: new Date(2027, 5, 1), endDate: new Date(2027, 5, 3) };
    expect(upcoming([soon, far, past, ongoing], now)).toEqual([ongoing, soon]);
  });
});
