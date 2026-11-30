import { sketchState, sketchStatus } from "@utils/sketches";

const msg = (id: string, kind?: any, extra: any = {}) => ({ id, kind, sentAt: new Date(), ...extra });

describe("sketch versions", () => {
  it("starts at v1 with nothing to approve", () => {
    const s = sketchState([msg("a"), msg("b", "text")]);
    expect(s.nextVersion).toBe(1);
    expect(s.latestSketchId).toBeNull();
  });

  it("waits on the latest sketch and supersedes older ones", () => {
    const s = sketchState([msg("s1", "sketch", { sketchVersion: 1 }), msg("t"), msg("s2", "sketch", { sketchVersion: 2 })]);
    expect(s.nextVersion).toBe(3);
    expect(sketchStatus("s2", s)).toBe("awaiting");
    expect(sketchStatus("s1", s)).toBe("superseded");
  });

  it("marks the approved version, latest approval wins", () => {
    const s = sketchState([
      msg("s1", "sketch", { sketchVersion: 1 }),
      msg("s2", "sketch", { sketchVersion: 2 }),
      msg("a1", "sketch_approval", { approvesMessageId: "s2" }),
      msg("a2", "sketch_approval", { approvesMessageId: "s1" }),
    ]);
    expect(s.approvedId).toBe("s1");
    expect(s.approvedVersion).toBe(1);
    expect(sketchStatus("s1", s)).toBe("approved");
    expect(sketchStatus("s2", s)).toBe("superseded");
  });

  it("a new version after approval asks again", () => {
    const s = sketchState([
      msg("s1", "sketch", { sketchVersion: 1 }),
      msg("a1", "sketch_approval", { approvesMessageId: "s1" }),
      msg("s2", "sketch", { sketchVersion: 2 }),
    ]);
    expect(sketchStatus("s1", s)).toBe("approved");
    expect(sketchStatus("s2", s)).toBe("awaiting");
  });

  it("ignores approvals of unknown messages", () => {
    const s = sketchState([msg("s1", "sketch", { sketchVersion: 1 }), msg("a", "sketch_approval", { approvesMessageId: "nope" })]);
    expect(s.approvedId).toBeNull();
  });
});
