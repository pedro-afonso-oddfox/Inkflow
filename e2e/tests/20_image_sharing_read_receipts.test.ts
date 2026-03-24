/**
 * E2E TEST — Image sharing & read receipts (flow 20)
 *
 * Covers:
 *  1. Client can see the image picker button in their conversation screen
 *  2. Client sends a text message that will later receive a "Seen" receipt
 *  3. Artist opens the conversation via More → Inbox (triggering lastReadAtArtist write)
 *  4. Client re-opens the conversation and sees "Seen" under their last message
 *
 * Prerequisites: a conversation must already exist between the seeded
 * artist (Alex Reyes) and the seeded client.  The messaging test (09)
 * creates one; run the full suite or make sure the emulator is seeded.
 */

import { by, device, element, waitFor } from "detox";
import { loginAsClient, logoutAsClient, loginAsArtist, logoutAsArtist } from "../helpers/auth";

describe("20 — Image sharing & read receipts", () => {
  // ── Part 1: Client opens conversation and sees image picker ────────────────

  describe("client conversation screen", () => {
    beforeAll(async () => {
      await device.launchApp({ newInstance: true });
      await loginAsClient();
    });

    afterAll(async () => {
      await logoutAsClient();
    });

    it("navigates to an existing conversation", async () => {
      await waitFor(element(by.text("Messages"))).toBeVisible().withTimeout(8_000);
      await element(by.text("Messages")).tap();
      await waitFor(element(by.text("Alex Reyes"))).toBeVisible().withTimeout(15_000);
      await element(by.text("Alex Reyes")).tap();
      await waitFor(element(by.id("message-input"))).toBeVisible().withTimeout(15_000);
    });

    it("shows the image picker button in client conversation screen", async () => {
      await waitFor(element(by.id("client-image-picker-button")))
        .toBeVisible()
        .withTimeout(5_000);
    });

    it("sends a text message that will later show a Seen receipt", async () => {
      await element(by.id("message-input")).replaceText("Read receipt test message");
      await element(by.id("send-button")).tap();
      await waitFor(element(by.text("Read receipt test message")).atIndex(0))
        .toBeVisible()
        .withTimeout(15_000);
    });
  });

  // ── Part 2: Artist opens the conversation → triggers lastReadAtArtist ──────

  describe("artist reads conversation", () => {
    beforeAll(async () => {
      await device.launchApp({ newInstance: true });
      await loginAsArtist();
    });

    afterAll(async () => {
      try { await device.pressBack(); } catch {}
      await logoutAsArtist();
    });

    it("navigates to Inbox via More tab", async () => {
      await waitFor(element(by.text("More"))).toBeVisible().withTimeout(8_000);
      await element(by.text("More")).tap();
      await waitFor(element(by.text("Inbox"))).toBeVisible().withTimeout(8_000);
      await element(by.text("Inbox")).tap();
    });

    it("opens the conversation", async () => {
      try {
        await waitFor(element(by.id("conversation-row")).atIndex(0))
          .toBeVisible()
          .withTimeout(10_000);
        await element(by.id("conversation-row")).atIndex(0).tap();
      } catch {
        // Try finding by the message preview text
        await waitFor(element(by.text("Read receipt test message")))
          .toBeVisible()
          .withTimeout(10_000);
        await element(by.text("Read receipt test message")).tap();
      }
      await waitFor(element(by.id("artist-message-input")))
        .toBeVisible()
        .withTimeout(15_000);
    });

    it("shows the image picker button in artist conversation screen", async () => {
      await waitFor(element(by.id("artist-image-picker-button")))
        .toBeVisible()
        .withTimeout(5_000);
    });
  });

  // ── Part 3: Client re-opens conversation → "Seen" label appears ───────────

  describe("client sees Seen receipt after artist opens conversation", () => {
    beforeAll(async () => {
      await device.launchApp({ newInstance: true });
      await loginAsClient();
    });

    afterAll(async () => {
      await logoutAsClient();
    });

    it("navigates back to the same conversation", async () => {
      await waitFor(element(by.text("Messages"))).toBeVisible().withTimeout(8_000);
      await element(by.text("Messages")).tap();
      await waitFor(element(by.text("Alex Reyes"))).toBeVisible().withTimeout(15_000);
      await element(by.text("Alex Reyes")).tap();
      await waitFor(element(by.id("message-input"))).toBeVisible().withTimeout(15_000);
    });

    it("shows Seen under the last message the artist has read", async () => {
      await waitFor(element(by.text("Seen")))
        .toBeVisible()
        .withTimeout(15_000);
    });
  });
});
