/**
 * I18N CONFIG TESTS
 *
 * Verifies that the i18n setup initializes correctly and translation
 * keys are resolved in both English and Portuguese.
 */

// Mock expo-localization before importing i18n config
jest.mock("expo-localization", () => ({
  getLocales: () => [{ languageCode: "en", regionCode: "US" }],
}));

import i18n from "../../src/config/i18n";
import en from "../../src/locales/en.json";
import pt from "../../src/locales/pt.json";

describe("i18n — initialization", () => {
  it("initializes without throwing", () => {
    expect(i18n.isInitialized).toBe(true);
  });

  it("falls back to English by default", () => {
    expect(i18n.language).toBe("en");
  });

  it("has both en and pt resources loaded", () => {
    const enBundle = i18n.getResourceBundle("en", "translation");
    const ptBundle = i18n.getResourceBundle("pt", "translation");
    expect(enBundle).toBeTruthy();
    expect(ptBundle).toBeTruthy();
  });
});

describe("i18n — English translations", () => {
  beforeAll(() => i18n.changeLanguage("en"));

  it("translates common.save", () => {
    expect(i18n.t("common.save")).toBe(en.common.save);
  });

  it("translates auth.artistCta", () => {
    expect(i18n.t("auth.artistCta")).toBe(en.auth.artistCta);
  });

  it("translates messaging.seen", () => {
    expect(i18n.t("messaging.seen")).toBe(en.messaging.seen);
  });

  it("translates appointments.status.confirmed", () => {
    expect(i18n.t("appointments.status.confirmed")).toBe(en.appointments.status.confirmed);
  });

  it("does not return a key for missing translations (falls back to key)", () => {
    const result = i18n.t("nonexistent.key");
    expect(result).toBe("nonexistent.key");
  });
});

describe("i18n — Portuguese translations", () => {
  beforeAll(() => i18n.changeLanguage("pt"));
  afterAll(() => i18n.changeLanguage("en"));

  it("translates common.save to Portuguese", () => {
    expect(i18n.t("common.save")).toBe(pt.common.save);
  });

  it("translates auth.artistCta to Portuguese", () => {
    expect(i18n.t("auth.artistCta")).toBe(pt.auth.artistCta);
  });

  it("translates messaging.seen to Portuguese", () => {
    expect(i18n.t("messaging.seen")).toBe(pt.messaging.seen);
  });

  it("translates appointments.status.confirmed to Portuguese", () => {
    expect(i18n.t("appointments.status.confirmed")).toBe(pt.appointments.status.confirmed);
  });

  it("translates navigation.explore to Portuguese", () => {
    expect(i18n.t("navigation.explore")).toBe(pt.navigation.explore);
  });
});

describe("i18n — language switching", () => {
  it("switches between languages at runtime", async () => {
    await i18n.changeLanguage("en");
    expect(i18n.t("common.save")).toBe("Save");

    await i18n.changeLanguage("pt");
    expect(i18n.t("common.save")).toBe("Guardar");

    // Reset
    await i18n.changeLanguage("en");
  });
});

describe("i18n — translation completeness", () => {
  it("Portuguese has all top-level namespaces that English has", () => {
    const enKeys = Object.keys(en);
    const ptKeys = Object.keys(pt);
    expect(ptKeys).toEqual(expect.arrayContaining(enKeys));
  });

  it("Portuguese common namespace has all keys that English does", () => {
    const enKeys = Object.keys(en.common);
    const ptKeys = Object.keys(pt.common);
    expect(ptKeys).toEqual(expect.arrayContaining(enKeys));
  });

  it("Portuguese auth namespace has all keys that English does", () => {
    const enKeys = Object.keys(en.auth);
    const ptKeys = Object.keys(pt.auth);
    expect(ptKeys).toEqual(expect.arrayContaining(enKeys));
  });

  it("Portuguese a11y namespace has all screen-reader labels that English does", () => {
    const enKeys = Object.keys(en.a11y);
    const ptKeys = Object.keys(pt.a11y);
    expect(ptKeys).toEqual(expect.arrayContaining(enKeys));
  });

  it("pluralises the star rating label in both languages", () => {
    expect(i18n.t("a11y.star", { count: 1, lng: "en" })).toBe("1 star");
    expect(i18n.t("a11y.star", { count: 4, lng: "en" })).toBe("4 stars");
    expect(i18n.t("a11y.star", { count: 4, lng: "pt" })).toBe("4 estrelas");
  });
});
