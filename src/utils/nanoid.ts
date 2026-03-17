/**
 * Tiny nanoid-like unique ID generator.
 * Uses expo-crypto's randomUUID under the hood for true randomness.
 * Returns a URL-safe 21-character string, matching the nanoid default.
 */
import * as Crypto from "expo-crypto";

export function nanoid(): string {
  return Crypto.randomUUID().replace(/-/g, "").slice(0, 21);
}
