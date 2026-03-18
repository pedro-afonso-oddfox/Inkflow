/**
 * INKFLOW CLOUD FUNCTIONS
 *
 * These run on Google's servers — they have access to the Firebase Admin SDK
 * which can do things client code cannot (set custom claims, bypass rules, etc.).
 *
 * Custom claims are the scalability fix for Firestore security rules:
 * instead of doing a document read on every `isArtist()` / `isClient()` check,
 * the role is embedded directly in the user's auth token.
 */

import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { onCall, HttpsError } from "firebase-functions/v2/https";

initializeApp();

/**
 * setRoleClaim — callable from the client after registration.
 *
 * Sets `isArtist: true` or `isClient: true` on the user's auth token.
 * Claims are additive: an artist who also registers as a client will
 * end up with `{ isArtist: true, isClient: true }`.
 *
 * After this returns, the client MUST call `getIdToken(true)` to force-
 * refresh the local token and pick up the new claim immediately.
 */
export const setRoleClaim = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }

  const role = request.data?.role as string | undefined;
  if (role !== "artist" && role !== "client") {
    throw new HttpsError("invalid-argument", 'role must be "artist" or "client".');
  }

  const uid = request.auth.uid;
  const claimKey = role === "artist" ? "isArtist" : "isClient";

  // Fetch existing claims so we don't overwrite the other role
  const user = await getAuth().getUser(uid);
  const existing = (user.customClaims ?? {}) as Record<string, unknown>;

  // No-op if already set
  if (existing[claimKey] === true) {
    return { success: true, alreadySet: true };
  }

  await getAuth().setCustomUserClaims(uid, { ...existing, [claimKey]: true });
  return { success: true, alreadySet: false };
});
