import { isoWeek, sheetClosesAt, cityKey, isClaimable } from "@utils/flash";

describe("isoWeek", () => {
  it.each([
    ["2026-11-30", "2026-W49"], // Monday
    ["2026-12-06", "2026-W49"], // Sunday, same week
    ["2026-01-01", "2026-W01"], // Thursday → week 1
    ["2027-01-01", "2026-W53"], // Friday → last week of 2026
    ["2024-12-30", "2025-W01"], // Monday belonging to next ISO year
  ])("%s → %s", (iso, id) => {
    const [y, m, d] = iso.split("-").map(Number);
    expect(isoWeek(new Date(y, m - 1, d, 12)).id).toBe(id);
  });
});

describe("sheetClosesAt", () => {
  it("is next Monday at midnight", () => {
    const close = sheetClosesAt(new Date(2026, 11, 2, 15)); // Wednesday
    expect([close.getFullYear(), close.getMonth(), close.getDate(), close.getHours()]).toEqual([2026, 11, 7, 0]);
  });
  it("on Sunday closes the next day", () => {
    expect(sheetClosesAt(new Date(2026, 11, 6, 23)).getDate()).toBe(7);
  });
  it("on Monday closes a week later", () => {
    expect(sheetClosesAt(new Date(2026, 10, 30, 9)).getDate()).toBe(7);
  });
});

describe("cityKey", () => {
  it("normalises case, accents and spaces", () => {
    expect(cityKey(" Lisboa ")).toBe("lisboa");
    expect(cityKey("ÉVORA")).toBe("evora");
    expect(cityKey("São Paulo")).toBe("sao paulo");
  });
});

describe("isClaimable", () => {
  const now = new Date(2026, 10, 30, 12, 0);
  it("available designs can be claimed", () => {
    expect(isClaimable({ status: "available" }, now)).toBe(true);
  });
  it("held designs only once the hold has run out", () => {
    expect(isClaimable({ status: "held", heldUntil: new Date(2026, 10, 30, 12, 5) }, now)).toBe(false);
    expect(isClaimable({ status: "held", heldUntil: new Date(2026, 10, 30, 11, 59) }, now)).toBe(true);
  });
  it("claimed designs never", () => {
    expect(isClaimable({ status: "claimed" }, now)).toBe(false);
  });
});
