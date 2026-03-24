/**
 * INTERNATIONALIZATION (i18n) SETUP
 *
 * Uses react-i18next + expo-localization to detect and serve the user's
 * preferred language. Currently supports:
 *   - English (en) — default
 *   - Portuguese (pt) — Brazil / Portugal
 *
 * HOW IT WORKS:
 * 1. expo-localization reads the device locale (e.g., "pt-BR", "en-US")
 * 2. i18next selects the closest matching translation namespace
 * 3. React components call `useTranslation()` to get the `t()` function
 *
 * TO ADD A NEW LANGUAGE:
 * 1. Create src/locales/<code>.json with the same keys as en.json
 * 2. Import and add it to the `resources` map below
 * 3. That's it — i18next handles fallback to English automatically
 *
 * USAGE:
 *   import { useTranslation } from "react-i18next";
 *   const { t } = useTranslation();
 *   <Text>{t("common.save")}</Text>
 */

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "expo-localization";

import en from "../locales/en.json";
import pt from "../locales/pt.json";

// Detect device language — expo-localization returns an ordered list of
// preferred locales (most preferred first). We take the language code
// portion only (e.g., "pt-BR" → "pt").
// Wrapped in try/catch: the native module may not be available in older APKs
// or during e2e tests running against a stale build.
let deviceLanguage = "en";
try {
  const deviceLocales = getLocales();
  deviceLanguage = deviceLocales[0]?.languageCode ?? "en";
} catch {
  // Fall back to English — harmless for e2e and old APK builds
}

const SUPPORTED = ["en", "pt"] as const;
type SupportedLang = (typeof SUPPORTED)[number];

function resolveLanguage(code: string): SupportedLang {
  if ((SUPPORTED as readonly string[]).includes(code)) return code as SupportedLang;
  // Partial match — e.g., "pt-BR" matches "pt"
  const prefix = code.split("-")[0];
  if ((SUPPORTED as readonly string[]).includes(prefix)) return prefix as SupportedLang;
  return "en";
}

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      pt: { translation: pt },
    },
    lng: resolveLanguage(deviceLanguage),
    fallbackLng: "en",
    interpolation: {
      // React already escapes values — no need for i18next to do it too
      escapeValue: false,
    },
    // Disable debug in production
    debug: false,
  });

export default i18n;

/**
 * Change the active language at runtime (e.g., from a settings screen).
 * Persists to AsyncStorage via a custom language detector — or call this
 * directly and handle persistence in the settings screen.
 */
export function changeLanguage(code: SupportedLang): Promise<Function> {
  return i18n.changeLanguage(code);
}

export type { SupportedLang };
