jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: "opened" })) }));
jest.mock("@config/i18n", () => ({ __esModule: true, default: { language: "en" } }));

import * as WebBrowser from "expo-web-browser";
import i18n from "@config/i18n";
import { legalUrl, openLegal, LEGAL_BASE_URL } from "../../src/utils/legal";

describe("legalUrl", () => {
  it("returns the English pages for English and unknown languages", () => {
    expect(legalUrl("privacy", "en")).toBe(`${LEGAL_BASE_URL}/privacy.html`);
    expect(legalUrl("terms", "fr")).toBe(`${LEGAL_BASE_URL}/terms.html`);
  });

  it("returns the Portuguese pages for pt and pt-BR", () => {
    expect(legalUrl("privacy", "pt")).toBe(`${LEGAL_BASE_URL}/pt/privacidade.html`);
    expect(legalUrl("terms", "pt-BR")).toBe(`${LEGAL_BASE_URL}/pt/termos.html`);
  });
});

describe("openLegal", () => {
  it("opens the page for the current app language", async () => {
    (i18n as { language: string }).language = "pt";
    await openLegal("terms");
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(`${LEGAL_BASE_URL}/pt/termos.html`);
  });
});
