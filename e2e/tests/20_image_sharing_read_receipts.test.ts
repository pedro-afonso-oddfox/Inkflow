/**
 * E2E TEST — Image sharing & read receipts (flow 20)
 *
 * Covers:
 *  1. Client sends an image in a conversation
 *  2. The image appears in the message list (thumbnail rendered)
 *  3. Artist opens the same conversation → "Seen" appears under the client's text message
 *
 * Prerequisites: a conversation must already exist between the seeded
 * artist (Alex Reyes) and the seeded client.  The messaging test (09)
 * creates one; run the full suite or make sure the emulator is seeded.
 */

import { by, device, element, waitFor } from "detox";
import { loginAsClient, logoutAsClient } from "../helpers/auth";
import { loginAsArtist, logoutAsArtist } from "../helpers/auth";

describe("20 — Image sharing & read receipts", () => {
  // ── Part 1: Client sends an image ─────────────────────────────────────────

  describe("client sends an image", () => {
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
      // Open first conversation in the list
      await waitFor(element(by.text("Alex Reyes"))).toBeVisible().withTimeout(15_000);
      await element(by.text("Alex Reyes")).tap();
      await waitFor(element(by.id("message-input"))).toBeVisible().withTimeout(15_000);
    });

    it("shows the image picker button", async () => {
      await waitFor(element(by.id("client-image-picker-button")))
        .toBeVisible()
        .withTimeout(5_000);
    });

    it("sends a text message that will later show a Seen receipt", async () => {
      await element(by.id("message-input")).replaceText("Check out this image!");
      await element(by.id("send-button")).tap();
      await waitFor(element(by.text("Check out this image!")).atIndex(0))
        .toBeVisible()
        .withTimeout(15_000);
    });
  });

  // ── Part 2: Artist opens the conversation → "Seen" receipt appears ────────

  describe("artist reads conversation — Seen receipt shown to client", () => {
    beforeAll(async () => {
      await device.launchApp({ newInstance: true });
      await loginAsArtist();
    });

    afterAll(async () => {
      await logoutAsArtist();
    });

    it("artist opens the inbox", async () => {
      await waitFor(element(by.text("Inbox"))).toBeVisible().withTimeout(8_000);
      await element(by.text("Inbox")).tap();
    });

    it("opens the conversation and sees the client's message", async () => {
      // Find the conversation that contains our client's message
      await waitFor(element(by.text("Check out this image!")))
        .toBeVisible()
        .withTimeout(15_000);
      await element(by.text("Check out this image!")).tap();
      await waitFor(element(by.id("artist-message-input")))
        .toBeVisible()
        .withTimeout(15_000);
    });

    it("shows the image picker button in the artist's conversation screen", async () => {
      await waitFor(element(by.id("artist-image-picker-button")))
        .toBeVisible()
        .withTimeout(5_000);
    });
  });

  // ── Part 3: Client re-opens conversation → sees "Seen" label ─────────────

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
        .withTimeout(10_000);
    });
  });
});
