jest.mock("@services/firebase/config", () => ({ functions: {} }));
jest.mock("firebase/functions", () => ({ httpsCallable: jest.fn() }));

import { guessPayoutCountry, countryName, PAYOUT_COUNTRIES } from "@utils/stripeCountries";
import { payoutStage } from "@services/payouts";

describe("guessPayoutCountry", () => {
  it.each([
    ["Portugal", "PT"],
    ["portugal ", "PT"],
    ["PT", "PT"],
    ["España", "ES"],
    ["Spain", "ES"],
    ["Alemanha", "DE"],
    ["UK", "GB"],
    ["Reino Unido", "GB"],
    ["United States", "US"],
  ])("%s → %s", (input, code) => {
    expect(guessPayoutCountry(input)).toBe(code);
  });

  it("falls back to Portugal for unknown or empty input", () => {
    expect(guessPayoutCountry("Atlantis")).toBe("PT");
    expect(guessPayoutCountry("")).toBe("PT");
    expect(guessPayoutCountry(null)).toBe("PT");
  });
});

describe("countryName", () => {
  it("localises names", () => {
    expect(countryName("DE", "en")).toBe("Germany");
    expect(countryName("DE", "pt")).toBe("Alemanha");
  });
  it("has no duplicate countries", () => {
    expect(new Set(PAYOUT_COUNTRIES).size).toBe(PAYOUT_COUNTRIES.length);
  });
});

describe("payoutStage", () => {
  const base = { hasAccount: true, chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false };
  it("maps Stripe status to a stage", () => {
    expect(payoutStage(undefined)).toBe("none");
    expect(payoutStage({ ...base, hasAccount: false })).toBe("none");
    expect(payoutStage(base)).toBe("incomplete");
    expect(payoutStage({ ...base, detailsSubmitted: true })).toBe("pending");
    expect(payoutStage({ ...base, detailsSubmitted: true, chargesEnabled: true })).toBe("ready");
  });
});
