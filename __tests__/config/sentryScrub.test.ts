import { scrubText, scrubEvent } from "@config/sentry";

describe("Sentry privacy scrubbing", () => {
  it("removes emails and tokens from text", () => {
    const out = scrubText("rita@demo.ink failed with ExponentPushToken[abc123] and pi_3Nabcdefghijk");
    expect(out).not.toMatch(/rita@demo\.ink|ExponentPushToken|pi_3N/);
  });

  it("keeps only the user id and drops request details", () => {
    const event = scrubEvent({
      type: undefined,
      user: { id: "uid1", email: "a@b.pt", ip_address: "1.2.3.4" },
      request: { url: "https://x.pt/a?token=secret", headers: { Authorization: "Bearer x" } },
      extra: { profile: { email: "a@b.pt", bio: "hi" } },
    } as any);
    expect(event.user).toEqual({ id: "uid1" });
    expect(event.request?.url).toBe("https://x.pt/a");
    expect(event.request?.headers).toBeUndefined();
    expect((event.extra as any).profile.email).toBe("[filtered]");
    expect((event.extra as any).profile.bio).toBe("hi");
  });
});
