/**
 * FIREBASE AUTH SERVICE
 *
 * 📚 LESSON: This file wraps Firebase's auth functions into our own helpers.
 * Instead of calling Firebase directly in every component, we centralize
 * auth logic here. This makes it easy to swap auth providers later.
 *
 * Pattern: Service layer — components call these functions,
 * not Firebase directly. Easier to test and maintain.
 *
 * DUAL-ROLE SUPPORT:
 * Firebase Auth allows only one account per email address. To support
 * the same person being both an artist AND a client, we:
 *   - Store artist profiles in the "users" collection (doc ID = uid)
 *   - Store client profiles in the "clientProfiles" collection (doc ID = uid)
 * The same Firebase Auth UID maps to up to two Firestore documents.
 */

import { defaultCurrency } from "@utils/money";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  User,
} from "@firebase/auth";
import { doc, setDoc, getDoc, updateDoc, deleteField, serverTimestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "./config";
import { removeCurrentDevicePushToken } from "@services/pushTokens";
import { UserRole, ArtistProfile, ClientProfile } from "@/types/models";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateSlug(displayName: string): string {
  return displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .substring(0, 30);
}

/**
 * Resolves the Firebase Auth user for registration.
 *
 * If the email is brand-new, creates a new Firebase Auth account.
 * If the email already exists, signs in to verify the user owns it.
 * This allows one person to register as both artist and client.
 */
async function resolveAuthUser(
  email: string,
  password: string
): Promise<{ user: User; isNew: boolean }> {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    return { user: credential.user, isNew: true };
  } catch (error: any) {
    if (error.code === "auth/email-already-in-use") {
      // Sign in to verify they own this account
      const credential = await signInWithEmailAndPassword(auth, email, password);
      return { user: credential.user, isNew: false };
    }
    throw error;
  }
}

// ─── Custom Claims ────────────────────────────────────────────────────────────

/**
 * Calls the `setRoleClaim` Cloud Function to embed the role in the user's
 * auth token, then force-refreshes the token so the new claim is active
 * immediately. This eliminates the Firestore document read that `isArtist()`
 * / `isClient()` previously did on every protected write.
 */
async function applyRoleClaim(user: User, role: "artist" | "client"): Promise<void> {
  try {
    const fn = httpsCallable<{ role: string }, { success: boolean; alreadySet: boolean }>(
      functions,
      "setRoleClaim"
    );
    await fn({ role });
    // Force-refresh so the new claim is in the local token immediately.
    // Without this, the claim only appears after the token auto-refreshes (~1h).
    await user.getIdToken(true);
  } catch (err) {
    // Non-fatal: rules fall back to the Firestore doc read for users
    // whose token hasn't been updated yet, so the app remains functional.
    console.warn("[applyRoleClaim] Failed to set custom claim:", err);
  }
}

// ─── Registration ─────────────────────────────────────────────────────────────

/**
 * Register a new artist account.
 * Artist profiles are stored in the "users" collection.
 */
export async function registerArtist(
  email: string,
  password: string,
  displayName: string,
  baseCity: string,
  baseCountry: string
): Promise<ArtistProfile> {
  const { user, isNew } = await resolveAuthUser(email, password);

  if (isNew) {
    await updateProfile(user, { displayName });
  }

  // Guard: prevent overwriting an existing artist profile
  const existing = await getDoc(doc(db, "users", user.uid));
  if (existing.exists() && existing.data().role === UserRole.ARTIST) {
    throw Object.assign(
      new Error("You already have an artist account with this email."),
      { code: "app/role-already-exists" }
    );
  }

  const artistProfile: Omit<ArtistProfile, "createdAt" | "updatedAt" | "ageConfirmedAt"> & {
    createdAt: ReturnType<typeof serverTimestamp>;
    updatedAt: ReturnType<typeof serverTimestamp>;
    ageConfirmedAt: ReturnType<typeof serverTimestamp>;
  } = {
    id: user.uid,
    // The artist profile is readable by every signed-in user, so the login
    // email is not stored on it. The app reads it from Firebase Auth instead.
    email: "",
    displayName,
    avatarUrl: null,
    role: UserRole.ARTIST,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    fcmTokens: [],
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    // Registration requires the 18+ checkbox, so the account confirmed its age now.
    ageConfirmedAt: serverTimestamp(),
    bio: "",
    styles: [],
    priceRangeMin: 0,
    priceRangeMax: 0,
    currency: defaultCurrency(),
    instagramHandle: null,
    tiktokHandle: null,
    websiteUrl: null,
    baseCity,
    baseCountry,
    baseCoordinates: null,
    isAcceptingRequests: true,
    portfolioImageUrls: [],
    coverImageUrl: null,
    googleCalendarId: null,
    integrations: {
      whatsapp: { connected: false, phoneNumber: null, accessToken: null },
      instagram: { connected: false, userId: null, accessToken: null, pageId: null },
      tiktok: { connected: false, userId: null, accessToken: null },
      googleCalendar: { connected: false, calendarId: null, refreshToken: null },
      googleChat: { connected: false, spaceId: null, webhookUrl: null },
      email: { connected: false, address: null, smtpConfigured: false },
    },
    gamification: {
      level: 1,
      currentXP: 0,
      totalXP: 0,
      xpToNextLevel: 500,
      badges: [],
      streaks: {
        postingStreak: 0,
        longestPostingStreak: 0,
        bookingStreak: 0,
        lastPostDate: null,
        lastBookingDate: null,
      },
      leaderboardRank: null,
    },
    stats: {
      totalAppointments: 0,
      completedAppointments: 0,
      cancelledAppointments: 0,
      averageRating: null,
      reviewCount: 0,
      repeatClientPercentage: 0,
      totalEarnings: 0,
      profileViewCount: 0,
    },
    isVerified: false,
    slug: generateSlug(displayName),
  };

  const { email: _privateEmail, ...publicProfile } = artistProfile;
  await setDoc(doc(db, "users", user.uid), publicProfile);

  // Embed role in auth token so Firestore rules skip the doc read
  await applyRoleClaim(user, "artist");

  return {
    ...artistProfile,
    email,
    createdAt: new Date(),
    updatedAt: new Date(),
    ageConfirmedAt: new Date(),
  } as ArtistProfile;
}

/**
 * Register a new client account.
 * Client profiles are stored in "clientProfiles" (separate from "users")
 * so the same person can be both an artist and a client.
 */
export async function registerClient(
  email: string,
  password: string,
  displayName: string
): Promise<ClientProfile> {
  const { user, isNew } = await resolveAuthUser(email, password);

  if (isNew) {
    await updateProfile(user, { displayName });
  }

  // Guard: prevent overwriting an existing client profile
  const existing = await getDoc(doc(db, "clientProfiles", user.uid));
  if (existing.exists()) {
    throw Object.assign(
      new Error("You already have a client account with this email."),
      { code: "app/role-already-exists" }
    );
  }

  const clientProfile: Omit<ClientProfile, "createdAt" | "updatedAt" | "ageConfirmedAt"> & {
    createdAt: ReturnType<typeof serverTimestamp>;
    updatedAt: ReturnType<typeof serverTimestamp>;
    ageConfirmedAt: ReturnType<typeof serverTimestamp>;
  } = {
    id: user.uid,
    email,
    displayName,
    avatarUrl: null,
    role: UserRole.CLIENT,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    fcmTokens: [],
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    // Registration requires the 18+ checkbox, so the account confirmed its age now.
    ageConfirmedAt: serverTimestamp(),
    phone: null,
    preferredStyles: [],
    gamification: {
      loyaltyPoints: 0,
      level: 1,
      badges: [],
      visitCount: 0,
      referralCount: 0,
    },
    connectedArtistIds: [],
  };

  await setDoc(doc(db, "clientProfiles", user.uid), clientProfile);

  // Embed role in auth token so Firestore rules skip the doc read
  await applyRoleClaim(user, "client");

  return {
    ...clientProfile,
    createdAt: new Date(),
    updatedAt: new Date(),
    ageConfirmedAt: new Date(),
  } as ClientProfile;
}

// ─── Auth ──────────────────────────────────────────────────────────────────────

export async function signIn(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function signOut(): Promise<void> {
  if (auth.currentUser) {
    await removeCurrentDevicePushToken(auth.currentUser.uid);
  }
  await firebaseSignOut(auth);
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email);
}

// ─── Profile Fetching ─────────────────────────────────────────────────────────

/**
 * Fetch a specific role's profile for this UID.
 *
 * Artists → "users" collection
 * Clients → "clientProfiles" collection (falls back to "users" for
 *           legacy seed data that stored clients there)
 */
export async function fetchUserProfile(
  uid: string,
  role: UserRole
): Promise<ArtistProfile | ClientProfile | null> {
  const currentUser = auth.currentUser;

  if (role === UserRole.ARTIST) {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists() || snap.data().role !== UserRole.ARTIST) return null;

    // Backfill custom claim for existing users who registered before this was added
    if (currentUser) {
      const token = await currentUser.getIdTokenResult();
      if (!token.claims.isArtist) {
        applyRoleClaim(currentUser, "artist"); // fire-and-forget — non-blocking
      }
    }

    const data = snap.data();
    // Older profiles still carry the login email on the public doc: remove it
    // (best effort; the daily stripPublicEmails function catches the rest).
    if (currentUser?.uid === uid && (data.email || data.integrations?.email?.address)) {
      updateDoc(doc(db, "users", uid), {
        email: deleteField(),
        "integrations.email.address": null,
      }).catch(() => {});
    }
    return { id: snap.id, ...data, email: currentUser?.email ?? "" } as ArtistProfile;
  }

  // Client: check dedicated collection first, fall back to "users" (seed data)
  const snap = await getDoc(doc(db, "clientProfiles", uid));
  if (snap.exists()) {
    if (currentUser) {
      const token = await currentUser.getIdTokenResult();
      if (!token.claims.isClient) {
        applyRoleClaim(currentUser, "client"); // fire-and-forget
      }
    }
    return { id: snap.id, ...snap.data() } as ClientProfile;
  }

  const fallback = await getDoc(doc(db, "users", uid));
  if (fallback.exists() && fallback.data().role === UserRole.CLIENT) {
    if (currentUser) {
      const token = await currentUser.getIdTokenResult();
      if (!token.claims.isClient) {
        applyRoleClaim(currentUser, "client"); // fire-and-forget
      }
    }
    return { id: fallback.id, ...fallback.data(), email: currentUser?.email ?? fallback.data().email ?? "" } as ClientProfile;
  }
  return null;
}

/**
 * Returns all roles this UID has registered profiles for.
 * Used on the login screen to show a role selector when a user has both.
 */
export async function getUserRoles(uid: string): Promise<UserRole[]> {
  const [userSnap, clientSnap] = await Promise.all([
    getDoc(doc(db, "users", uid)),
    getDoc(doc(db, "clientProfiles", uid)),
  ]);

  const roles: UserRole[] = [];

  if (userSnap.exists() && userSnap.data().role === UserRole.ARTIST) {
    roles.push(UserRole.ARTIST);
  }

  // Client profile in dedicated collection
  if (clientSnap.exists()) {
    roles.push(UserRole.CLIENT);
  }

  // Legacy: client profile stored in "users" (seed data)
  if (userSnap.exists() && userSnap.data().role === UserRole.CLIENT) {
    roles.push(UserRole.CLIENT);
  }

  return [...new Set(roles)]; // dedupe
}

/**
 * Subscribe to auth state changes.
 * Returns an unsubscribe function — call it when the screen unmounts.
 */
export function subscribeToAuthChanges(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

// ─── Account Deletion (GDPR) ──────────────────────────────────────────────────

/**
 * Permanently deletes the Firebase Auth account.
 *
 * Firebase requires re-authentication before sensitive operations like deletion.
 * We re-auth with the user's current password, then call deleteUser().
 *
 * This removes the Firebase Auth entry. The `onUserDeleted` Cloud Function
 * (functions/src/index.ts) then deletes the user's Firestore data and uploaded
 * files. It must be deployed for deletion to be complete.
 */
export async function deleteAccount(password: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("No authenticated user.");
  }

  // Re-authenticate: Firebase rejects deleteUser() if the session is older than a few minutes
  const credential = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, credential);

  await deleteUser(user);
}
