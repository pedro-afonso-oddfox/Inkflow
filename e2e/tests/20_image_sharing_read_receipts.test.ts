/**
 * E2E TEST — Image sharing & read receipts (flow 20)
 *
 * IMPORTANT: Uses a single top-level beforeAll/afterAll like every other Detox
 * test file. User switching (client → artist → client) happens inside `it`
 * blocks via explicit logout + device.launchApp({ newInstance: true }) + login.
 * This avoids the nested-describe + multiple-launchApp pattern that causes
 * Detox to lose the app connection and crash subsequent test files.
 *
 * Flow:
 *  1. Client opens conversation → sees image picker button
 *  2. Client sends a text message (to generate a read-receipt target)
 *  3. [Switch to artist] Artist opens conversation via More → Inbox
 *     → triggers resetUnreadCount which writes lastReadAtArtist
 *  4. [Switch to client] Client re-opens conversation → "Seen" appears
 */

import { by, device, element, waitFor } from "detox";
import { loginAsClient, logoutAsClient, loginAsArtist, logoutAsArtist } from "../helpers/auth";

describe("20 — Image sharing & read receipts", () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    await loginAsClient();
  });

  afterAll(async () => {
    // Best-effort cleanup — current user may be client or artist depending on which
    // test was last to run. Try client first, fall back to artist.
    try {
      await logoutAsClient();
    } catch {
      try { await logoutAsArtist(); } catch {}
    }
  });

  // ── Client side ────────────────────────────────────────────────────────────

  it("client: navigates to an existing conversation", async () => {
    await waitFor(element(by.text("Messages"))).toBeVisible().withTimeout(8_000);
    await element(by.text("Messages")).tap();
    await waitFor(element(by.text("Alex Reyes"))).toBeVisible().withTimeout(15_000);
    await element(by.text("Alex Reyes")).tap();
    await waitFor(element(by.id("message-input"))).toBeVisible().withTimeout(15_000);
  });

  it("client: shows the image picker button", async () => {
    await waitFor(element(by.id("client-image-picker-button")))
      .toBeVisible()
      .withTimeout(5_000);
  });

  it("client: sends a text message for the read receipt test", async () => {
    await element(by.id("message-input")).replaceText("Read receipt test message");
    await element(by.id("send-button")).tap();
    await waitFor(element(by.text("Read receipt test message")).atIndex(0))
      .toBeVisible()
      .withTimeout(15_000);
  });

  // ── Switch to artist ───────────────────────────────────────────────────────

  it("artist: opens conversation via More → Inbox (writes lastReadAtArtist)", async () => {
    await logoutAsClient();
    await device.launchApp({ newInstance: true });
    await loginAsArtist();

    // Navigate to Inbox via More tab (artist pattern)
    await waitFor(element(by.text("More"))).toBeVisible().withTimeout(8_000);
    await element(by.text("More")).tap();
    await waitFor(element(by.text("Inbox"))).toBeVisible().withTimeout(8_000);
    await element(by.text("Inbox")).tap();

    // Open first conversation row; fall back to preview text match
    try {
      await waitFor(element(by.id("conversation-row")).atIndex(0))
        .toBeVisible()
        .withTimeout(10_000);
      await element(by.id("conversation-row")).atIndex(0).tap();
    } catch {
      await waitFor(element(by.text("Read receipt test message")))
        .toBeVisible()
        .withTimeout(10_000);
      await element(by.text("Read receipt test message")).tap();
    }

    await waitFor(element(by.id("artist-message-input")))
      .toBeVisible()
      .withTimeout(15_000);
  });

  it("artist: shows the image picker button", async () => {
    await waitFor(element(by.id("artist-image-picker-button")))
      .toBeVisible()
      .withTimeout(5_000);
  });

  // ── Switch back to client ──────────────────────────────────────────────────

  it("client: Seen receipt appears after artist read the conversation", async () => {
    try { await device.pressBack(); } catch {}
    await logoutAsArtist();
    await device.launchApp({ newInstance: true });
    await loginAsClient();

    await waitFor(element(by.text("Messages"))).toBeVisible().withTimeout(8_000);
    await element(by.text("Messages")).tap();
    await waitFor(element(by.text("Alex Reyes"))).toBeVisible().withTimeout(15_000);
    await element(by.text("Alex Reyes")).tap();
    await waitFor(element(by.id("message-input"))).toBeVisible().withTimeout(15_000);

    await waitFor(element(by.text("Seen")))
      .toBeVisible()
      .withTimeout(15_000);
  });
});
