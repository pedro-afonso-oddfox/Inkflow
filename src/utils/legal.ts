/**
 * LEGAL PAGES
 *
 * The privacy policy and terms are published with GitHub Pages from the
 * public repo pedro-afonso-oddfox/inkflow-legal (this app repo is private,
 * and Pages on private repos needs a paid plan). The source is kept in /docs
 * here. If the site moves (e.g. a custom domain), change LEGAL_BASE_URL —
 * the App Store and Google Play listings need the same URLs.
 */

import * as WebBrowser from "expo-web-browser";
import i18n from "@config/i18n";

export const LEGAL_BASE_URL = "https://pedro-afonso-oddfox.github.io/inkflow-legal";

export type LegalDoc = "privacy" | "terms";

const PATHS: Record<"en" | "pt", Record<LegalDoc, string>> = {
  en: { privacy: "privacy.html", terms: "terms.html" },
  pt: { privacy: "pt/privacidade.html", terms: "pt/termos.html" },
};

export function legalUrl(docName: LegalDoc, language: string = i18n.language): string {
  const lang = language?.startsWith("pt") ? "pt" : "en";
  return `${LEGAL_BASE_URL}/${PATHS[lang][docName]}`;
}

/** Opens the policy in an in-app browser, in the user's current language. */
export function openLegal(docName: LegalDoc): Promise<WebBrowser.WebBrowserResult> {
  return WebBrowser.openBrowserAsync(legalUrl(docName));
}
