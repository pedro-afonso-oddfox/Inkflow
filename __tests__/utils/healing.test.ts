import {
  healingDay, healingStage, healingProgress, canOfferToPortfolio, HEALING_DAYS, STAGE_TASK_KEYS, HEALING_STAGES,
} from "@utils/healing";

describe("healingDay", () => {
  const session = new Date(2026, 11, 1, 18, 30); // 1 Dec, evening

  it("is day 1 on the day of the session", () => {
    expect(healingDay(session, new Date(2026, 11, 1, 23, 59))).toBe(1);
  });

  it("counts calendar days, not 24h blocks", () => {
    expect(healingDay(session, new Date(2026, 11, 2, 8, 0))).toBe(2);
  });

  it("reaches day 28 four weeks later", () => {
    expect(healingDay(session, new Date(2026, 11, 28, 12, 0))).toBe(28);
  });

  it("never goes below 1 if the clock is behind", () => {
    expect(healingDay(session, new Date(2026, 10, 30))).toBe(1);
  });
});

describe("healingStage", () => {
  it.each([
    [1, "inflammation"], [3, "inflammation"],
    [4, "peeling"], [14, "peeling"],
    [15, "newSkin"], [27, "newSkin"],
    [28, "healed"], [60, "healed"],
  ])("day %i is %s", (day, stage) => {
    expect(healingStage(day as number)).toBe(stage);
  });
});

describe("healingProgress", () => {
  it("is capped between 0 and 1", () => {
    expect(healingProgress(14)).toBeCloseTo(0.5);
    expect(healingProgress(90)).toBe(1);
  });
});

describe("canOfferToPortfolio", () => {
  it("only from the last day", () => {
    expect(canOfferToPortfolio(HEALING_DAYS - 1)).toBe(false);
    expect(canOfferToPortfolio(HEALING_DAYS)).toBe(true);
  });
});

describe("STAGE_TASK_KEYS", () => {
  it("has tasks for every stage", () => {
    for (const s of HEALING_STAGES) expect(STAGE_TASK_KEYS[s].length).toBeGreaterThan(0);
  });
});
