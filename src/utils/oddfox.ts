/**
 * "MADE BY ODDFOX"
 *
 * Link from the settings / profile screens to the Oddfox site, in the app's
 * language, tagged so the site can count visits that come from InkFlow.
 */

import * as WebBrowser from "expo-web-browser";
import i18n from "@config/i18n";

const UTM = "utm_source=inkflow&utm_medium=app&utm_campaign=made_by";

export function oddfoxUrl(language: string = i18n.language): string {
  return `https://oddfox.pt/${language?.startsWith("pt") ? "pt/" : ""}?${UTM}`;
}

export function openOddfox(): Promise<WebBrowser.WebBrowserResult> {
  return WebBrowser.openBrowserAsync(oddfoxUrl());
}
