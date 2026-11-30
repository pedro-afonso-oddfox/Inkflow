/**
 * Countries where artists can receive deposits through Stripe Connect.
 * Keep in sync with CONNECT_COUNTRIES in functions/src/index.ts.
 */
export const PAYOUT_COUNTRIES = [
  "PT", "ES", "FR", "DE", "IT", "NL", "BE", "IE", "GB", "AT", "CH", "DK", "SE",
  "NO", "FI", "PL", "CZ", "GR", "HR", "HU", "RO", "BG", "SI", "SK", "LT", "LV",
  "EE", "LU", "MT", "CY", "US", "CA", "AU", "NZ",
] as const;

export type PayoutCountry = (typeof PAYOUT_COUNTRIES)[number];

/** Localised country name, e.g. ("PT", "pt") → "Portugal". */
export function countryName(code: string, language: string): string {
  try {
    const dn = new Intl.DisplayNames([language === "pt" ? "pt-PT" : "en-GB"], { type: "region" });
    return dn.of(code) ?? code;
  } catch {
    return code;
  }
}

function normalise(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

/**
 * Best guess of the artist's payout country from the free-text base country
 * they typed at sign-up ("Portugal", "UK", "pt"…). Falls back to Portugal.
 */
export function guessPayoutCountry(baseCountry: string | null | undefined): PayoutCountry {
  const input = normalise(baseCountry ?? "");
  if (!input) return "PT";
  const aliases: Record<string, PayoutCountry> = {
    uk: "GB", "united kingdom": "GB", england: "GB", scotland: "GB", wales: "GB",
    "reino unido": "GB", usa: "US", "united states": "US", "estados unidos": "US",
    // Native names artists may type
    espana: "ES", deutschland: "DE", italia: "IT", nederland: "NL", belgique: "BE",
    belgie: "BE", osterreich: "AT", schweiz: "CH", suisse: "CH", danmark: "DK",
    sverige: "SE", norge: "NO", suomi: "FI", polska: "PL", ellada: "GR",
    hrvatska: "HR", magyarorszag: "HU", eire: "IE",
  };
  if (aliases[input]) return aliases[input];
  for (const code of PAYOUT_COUNTRIES) {
    if (input === code.toLowerCase()) return code;
    if (input === normalise(countryName(code, "en")) || input === normalise(countryName(code, "pt"))) {
      return code;
    }
  }
  return "PT";
}
