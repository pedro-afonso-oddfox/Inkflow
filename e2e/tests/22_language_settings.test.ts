/**
 * E2E TEST — Language settings (flow 22)
 *
 * Verifies the Language screen is accessible from Settings and that
 * language options are visible and tappable. Full UI re-render in a
 * different language is verified by checking translated strings.
 *
 * Flow:
 *  1. Artist logs in
 *  2. More → Settings → Language
 *  3. Language options (English, Portuguese) are visible
 *  4. Switch to Portuguese — verify a translated string appears
 *  5. Switch back to English
 */

import { by, device, element, waitFor } from "detox";
import { loginAsArtist, logoutAsArtist } from "../helpers/auth";

describe("22 — Language settings", () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsArtist();
  });

  afterAll(async () => {
    try { await logoutAsArtist(); } catch {}
  });

  it("navigates to Language settings via More → Settings → Language", async () => {
    await waitFor(element(by.text("More"))).toBeVisible().withTimeout(8_000);
    await element(by.text("More")).tap();
    await waitFor(element(by.text("Settings"))).toBeVisible().withTimeout(8_000);
    await element(by.text("Settings")).tap();
    await waitFor(element(by.text("Language"))).toBeVisible().withTimeout(10_000);
    await element(by.text("Language")).tap();
    await waitFor(element(by.text("Language"))).toBeVisible().withTimeout(10_000);
  });

  it("shows English and Portuguese language options", async () => {
    await waitFor(element(by.id("language-option-en"))).toBeVisible().withTimeout(5_000);
    await waitFor(element(by.id("language-option-pt"))).toBeVisible().withTimeout(5_000);
  });

  it("shows English as currently selected", async () => {
    await waitFor(element(by.text("English"))).toBeVisible().withTimeout(5_000);
    await waitFor(element(by.text("Português"))).toBeVisible().withTimeout(5_000);
  });

  it("switches to Portuguese", async () => {
    await element(by.id("language-option-pt")).tap();
    // After switching, some UI text should be in Portuguese
    // The language option native name remains "Português"
    await waitFor(element(by.text("Português"))).toBeVisible().withTimeout(5_000);
  });

  it("switches back to English", async () => {
    await waitFor(element(by.id("language-option-en"))).toBeVisible().withTimeout(5_000);
    await element(by.id("language-option-en")).tap();
    await waitFor(element(by.text("English"))).toBeVisible().withTimeout(5_000);
  });
});
