import { zoneForPlacement, postZone, ZONE_MARKERS } from "@utils/bodyZones";

describe("zoneForPlacement", () => {
  it.each([
    ["Inner forearm", "arm"],
    ["antebraço", "arm"],
    ["Mão esquerda", "arm"],
    ["Costelas", "torso"],
    ["upper back", "torso"],
    ["Pescoço", "head"],
    ["behind the ear", "head"],
    ["Coxa", "leg"],
    ["barriga da perna", "leg"],
    ["Tornozelo", "foot"],
    ["dedo do pé", "foot"],
    ["ankle", "foot"],
  ])("%s → %s", (text, zone) => {
    expect(zoneForPlacement(text)).toBe(zone);
  });

  it("returns null when it can't tell", () => {
    expect(zoneForPlacement("")).toBeNull();
    expect(zoneForPlacement(null)).toBeNull();
    expect(zoneForPlacement("somewhere secret")).toBeNull();
  });

  it("doesn't match inside other words", () => {
    // "pe" must not match "peito"
    expect(zoneForPlacement("peito")).toBe("torso");
  });
});

describe("postZone", () => {
  it("prefers the zone the artist picked", () => {
    expect(postZone({ bodyZone: "leg", bodyPart: "forearm" })).toBe("leg");
    expect(postZone({ bodyPart: "forearm" })).toBe("arm");
  });
});

describe("ZONE_MARKERS", () => {
  it("has one marker per zone, A to E", () => {
    expect(ZONE_MARKERS.map((m) => m.label).join("")).toBe("ABCDE");
    expect(new Set(ZONE_MARKERS.map((m) => m.zone)).size).toBe(5);
  });
});
