import { nanoid } from "../../src/utils/nanoid";

describe("nanoid", () => {
  it("returns a non-empty string", () => {
    expect(typeof nanoid()).toBe("string");
    expect(nanoid().length).toBeGreaterThan(0);
  });

  it("returns unique IDs on successive calls", () => {
    const ids = Array.from({ length: 100 }, () => nanoid());
    const unique = new Set(ids);
    expect(unique.size).toBe(100);
  });

  it("uses only URL-safe characters", () => {
    const id = nanoid();
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
