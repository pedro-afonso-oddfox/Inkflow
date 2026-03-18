"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.setRoleClaim = void 0;
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
const https_1 = require("firebase-functions/v2/https");
(0, app_1.initializeApp)();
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
exports.setRoleClaim = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    const role = request.data?.role;
    if (role !== "artist" && role !== "client") {
        throw new https_1.HttpsError("invalid-argument", 'role must be "artist" or "client".');
    }
    const uid = request.auth.uid;
    const claimKey = role === "artist" ? "isArtist" : "isClient";
    // Fetch existing claims so we don't overwrite the other role
    const user = await (0, auth_1.getAuth)().getUser(uid);
    const existing = (user.customClaims ?? {});
    // No-op if already set
    if (existing[claimKey] === true) {
        return { success: true, alreadySet: true };
    }
    await (0, auth_1.getAuth)().setCustomUserClaims(uid, { ...existing, [claimKey]: true });
    return { success: true, alreadySet: false };
});
//# sourceMappingURL=index.js.map