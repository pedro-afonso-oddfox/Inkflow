/**
 * MONEY FORMATTING
 *
 * Every price in the app is shown in the artist's own currency (ISO 4217 code
 * stored on the artist profile, copied onto slots and appointments). Never
 * hard-code "$" or "€" in a screen: call formatMoney instead.
 */

import { getLocales } from "expo-localization";
import i18n from "@config/i18n";

/** Used when a record predates per-record currencies. Inkflow launches in Portugal. */
export const FALLBACK_CURRENCY = "EUR";

/** Currencies an artist can pick in Settings → Pricing. */
export const SUPPORTED_CURRENCIES = [
  "EUR", "USD", "GBP", "BRL", "CAD", "AUD", "JPY", "MXN",
  "CHF", "INR", "KRW", "ARS", "CLP", "COP", "PEN",
] as const;

/**
 * Formats an amount with its currency symbol for the current app language,
 * e.g. formatMoney(150, "EUR") → "€150" (en) or "150 €" (pt).
 * Whole amounts show no decimals; others show two.
 */
export function formatMoney(
  amount: number | null | undefined,
  currency: string | null | undefined,
  language: string = i18n.language
): string {
  if (amount == null || Number.isNaN(amount)) return "";
  const code = (currency || FALLBACK_CURRENCY).toUpperCase();
  const locale = language?.startsWith("pt") ? "pt-PT" : "en-GB";
  const whole = Number.isInteger(amount);
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(amount);
  } catch {
    // Unknown currency code or no Intl support: fall back to "150 EUR"
    return `${whole ? amount : amount.toFixed(2)} ${code}`;
  }
}

/**
 * Default currency for a new artist: the device region's currency when we
 * support it, otherwise EUR.
 */
export function defaultCurrency(): string {
  try {
    const code = getLocales()[0]?.currencyCode?.toUpperCase();
    if (code && (SUPPORTED_CURRENCIES as readonly string[]).includes(code)) return code;
  } catch {
    // Native module unavailable (tests, old builds)
  }
  return FALLBACK_CURRENCY;
}
