/**
 * PUSH TOKENS
 *
 * Expo push tokens are stored in pushTokens/{uid}, a doc only the owner can
 * read. (They used to sit on the profile doc, which every signed-in user can
 * read for artists — anyone holding a token can send pushes to that phone.)
 *
 * On sign-out we remove this device's token, so the next person to use the
 * phone doesn't receive the previous account's message previews.
 */
import { arrayRemove, arrayUnion, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "@services/firebase/config";

let currentDeviceToken: string | null = null;

export async function savePushToken(
  uid: string,
  token: string,
  collectionName: "users" | "clientProfiles"
): Promise<void> {
  currentDeviceToken = token;
  await setDoc(
    doc(db, "pushTokens", uid),
    { tokens: arrayUnion(token), updatedAt: serverTimestamp() },
    { merge: true }
  );
  // Clear the old, publicly readable copy on the profile (best effort).
  try {
    await updateDoc(doc(db, collectionName, uid), { fcmTokens: [] });
  } catch {
    // Profile may not exist yet; nothing to clear.
  }
}

/** Call before signing out, while the user can still write their own doc. */
export async function removeCurrentDevicePushToken(uid: string): Promise<void> {
  if (!currentDeviceToken) return;
  try {
    await updateDoc(doc(db, "pushTokens", uid), {
      tokens: arrayRemove(currentDeviceToken),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // No token doc: nothing to remove.
  } finally {
    currentDeviceToken = null;
  }
}
