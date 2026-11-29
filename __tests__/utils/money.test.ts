import { formatMoney, defaultCurrency, FALLBACK_CURRENCY } from "@utils/money";

jest.mock("@config/i18n", () => ({ __esModule: true, default: { language: "en" } }));
jest.mock("expo-localization", () => ({ getLocales: () => [{ languageCode: "pt", currencyCode: "EUR" }] }));

describe("formatMoney", () => {
  it("formats whole euro amounts without decimals", () => {
    expect(formatMoney(150, "EUR", "en")).toBe("€150");
  });

  it("uses the artist's currency, not dollars", () => {
    expect(formatMoney(80, "GBP", "en")).toBe("£80");
  });

  it("uses Portuguese formatting for pt", () => {
    expect(formatMoney(150, "EUR", "pt").replace(/\s/g, " ")).toBe("150 €");
  });

  it("keeps two decimals for fractional amounts", () => {
    expect(formatMoney(49.5, "EUR", "en")).toBe("€49.50");
  });

  it("falls back to EUR when the record has no currency", () => {
    expect(formatMoney(100, null, "en")).toBe(formatMoney(100, FALLBACK_CURRENCY, "en"));
  });

  it("returns an empty string for a missing amount", () => {
    expect(formatMoney(null, "EUR")).toBe("");
  });
});

describe("defaultCurrency", () => {
  it("uses the device region's currency when supported", () => {
    expect(defaultCurrency()).toBe("EUR");
  });
});
