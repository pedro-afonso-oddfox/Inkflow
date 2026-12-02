import { isSafeWebUrl, isTrustedImageUrl } from "@utils/safeUrl";

describe("isSafeWebUrl", () => {
  it("accepts plain web links", () => {
    expect(isSafeWebUrl("https://studio.example.com/book")).toBe(true);
    expect(isSafeWebUrl("http://example.pt")).toBe(true);
  });
  it("refuses other schemes and junk", () => {
    expect(isSafeWebUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeWebUrl("intent://scan#Intent;end")).toBe(false);
    expect(isSafeWebUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeWebUrl("inkflow://payouts")).toBe(false);
    expect(isSafeWebUrl(null)).toBe(false);
  });
});

describe("isTrustedImageUrl", () => {
  it("accepts our Firebase Storage", () => {
    expect(isTrustedImageUrl("https://firebasestorage.googleapis.com/v0/b/x/o/flash%2Fa.jpg?alt=media")).toBe(true);
    expect(isTrustedImageUrl("https://inkflow-55568.firebasestorage.app/flash/a.jpg")).toBe(true);
  });
  it("refuses other hosts and look-alikes", () => {
    expect(isTrustedImageUrl("https://evil.example.com/a.jpg")).toBe(false);
    expect(isTrustedImageUrl("https://firebasestorage.googleapis.com.evil.com/a.jpg")).toBe(false);
    expect(isTrustedImageUrl("https://evil.com@firebasestorage.googleapis.com/a.jpg")).toBe(false);
    expect(isTrustedImageUrl("http://firebasestorage.googleapis.com/a.jpg")).toBe(false);
  });
});
