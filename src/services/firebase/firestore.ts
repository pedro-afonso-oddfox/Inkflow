/**
 * FIRESTORE SERVICE LAYER
 *
 * 📚 LESSON: This file wraps all Firestore reads and writes with typed helpers.
 * Instead of writing raw Firestore calls scattered across every screen,
 * all database logic lives here. Benefits:
 * 1. Type safety — no more guessing what fields exist
 * 2. Single place to add caching, error handling, logging
 * 3. Easy to unit test
 *
 * Firestore key concepts:
 * - Collection: a list of documents (like a database table)
 * - Document: a single record with fields (like a database row)
 * - Reference: a pointer to a document or collection
 * - Query: a filtered/sorted collection read
 */

import i18n from "@config/i18n";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  limitToLast,
  startAfter,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  QueryConstraint,
  QueryDocumentSnapshot,
  runTransaction,
  increment,
} from "firebase/firestore";
import { db } from "./config";
import {
  ArtistProfile,
  ClientProfile,
  PortfolioPost,
  AvailabilitySlot,
  Trip,
  AppointmentRequest,
  AppointmentStatus,
  ClientRecord,
  ClientMediaItem,
  Conversation,
  Message,
  SlotStatus,
  Review,
} from "@/types/models";
import { PAGE_SIZE } from "@utils/constants";

// ─── Pagination ───────────────────────────────────────────────────────────────

export interface PageResult<T> {
  data: T[];
  hasMore: boolean;
  lastDoc: QueryDocumentSnapshot | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Converts Firestore Timestamp objects to JavaScript Date objects.
 * Firestore stores dates as Timestamps, but our models use Date.
 * We normalize this at the boundary (when reading from Firestore).
 */
function toDate(value: Timestamp | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  return value;
}

export function normalizeDoc<T>(
  id: string,
  data: Record<string, any>
): T {
  // Convert all Timestamp fields to Date objects recursively
  const normalized: Record<string, any> = { ...data, id };
  for (const key of Object.keys(normalized)) {
    // Check if it's a Timestamp-like object (has toDate and seconds properties)
    if (normalized[key] && typeof normalized[key] === 'object' && 'toDate' in normalized[key] && 'seconds' in normalized[key]) {
      normalized[key] = normalized[key].toDate();
    }
  }
  return normalized as T;
}

// ─── Artist Profiles ──────────────────────────────────────────────────────────

export async function getArtistProfile(
  artistId: string
): Promise<ArtistProfile | null> {
  const snap = await getDoc(doc(db, "users", artistId));
  if (!snap.exists()) return null;
  return normalizeDoc<ArtistProfile>(snap.id, snap.data());
}

export async function updateArtistProfile(
  artistId: string,
  updates: Partial<ArtistProfile>
): Promise<void> {
  await updateDoc(doc(db, "users", artistId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function updateClientProfile(
  clientId: string,
  updates: Partial<ClientProfile>
): Promise<void> {
  // Client profiles live in "clientProfiles"; fall back to "users" for legacy seed data
  const dedicated = doc(db, "clientProfiles", clientId);
  const snap = await getDoc(dedicated);
  const ref = snap.exists() ? dedicated : doc(db, "users", clientId);
  await updateDoc(ref, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Fetches a page of artist profiles for the explore feed.
 * Pass `after` (the last QueryDocumentSnapshot from the previous page) to get the next page.
 */
export async function getExploreArtists(
  filters?: { style?: string; city?: string },
  after?: QueryDocumentSnapshot | null,
  pageSize = PAGE_SIZE
): Promise<PageResult<ArtistProfile>> {
  const constraints: QueryConstraint[] = [
    where("role", "==", "artist"),
    where("isAcceptingRequests", "==", true),
    limit(pageSize),
  ];

  if (filters?.style) {
    constraints.push(where("styles", "array-contains", filters.style));
  }
  if (filters?.city) {
    constraints.push(where("baseCity", "==", filters.city));
  }
  if (after) {
    constraints.push(startAfter(after));
  }

  const q = query(collection(db, "users"), ...constraints);
  const snap = await getDocs(q);
  const artists = snap.docs.map((d) => normalizeDoc<ArtistProfile>(d.id, d.data()));
  return {
    data: artists,
    hasMore: snap.docs.length === pageSize,
    lastDoc: snap.docs[snap.docs.length - 1] ?? null,
  };
}

// ─── Portfolio Posts ──────────────────────────────────────────────────────────

export async function getArtistPortfolio(
  artistId: string,
  after?: QueryDocumentSnapshot | null,
  pageSize = PAGE_SIZE
): Promise<PageResult<PortfolioPost>> {
  const constraints: QueryConstraint[] = [
    where("artistId", "==", artistId),
    where("isPublic", "==", true),
    orderBy("createdAt", "desc"),
    limit(pageSize),
  ];
  if (after) constraints.push(startAfter(after));
  const snap = await getDocs(query(collection(db, "portfolioPosts"), ...constraints));
  const posts = snap.docs.map((d) => normalizeDoc<PortfolioPost>(d.id, d.data()));
  return { data: posts, hasMore: snap.docs.length === pageSize, lastDoc: snap.docs[snap.docs.length - 1] ?? null };
}

export async function createPortfolioPost(
  post: Omit<PortfolioPost, "id" | "createdAt" | "likeCount">
): Promise<string> {
  const docRef = await addDoc(collection(db, "portfolioPosts"), {
    ...post,
    likeCount: 0,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

/** Document ID format: `{postId}__{userId}` — one doc per user per post. */
function likeDocId(postId: string, userId: string) {
  return `${postId}__${userId}`;
}

export async function hasLikedPost(postId: string, userId: string): Promise<boolean> {
  const snap = await getDoc(doc(db, "portfolioLikes", likeDocId(postId, userId)));
  return snap.exists();
}

export async function likePost(postId: string, userId: string): Promise<void> {
  await runTransaction(db, async (tx) => {
    const likeRef = doc(db, "portfolioLikes", likeDocId(postId, userId));
    const likeSnap = await tx.get(likeRef);
    if (likeSnap.exists()) return; // already liked — idempotent
    tx.set(likeRef, { postId, userId, createdAt: serverTimestamp() });
    tx.update(doc(db, "portfolioPosts", postId), { likeCount: increment(1) });
  });
}

export async function unlikePost(postId: string, userId: string): Promise<void> {
  await runTransaction(db, async (tx) => {
    const likeRef = doc(db, "portfolioLikes", likeDocId(postId, userId));
    const likeSnap = await tx.get(likeRef);
    if (!likeSnap.exists()) return; // not liked — idempotent
    tx.delete(likeRef);
    tx.update(doc(db, "portfolioPosts", postId), { likeCount: increment(-1) });
  });
}

// ─── Availability Slots ───────────────────────────────────────────────────────

export async function getArtistSlots(
  artistId: string,
  status?: SlotStatus
): Promise<AvailabilitySlot[]> {
  const constraints: QueryConstraint[] = [
    where("artistId", "==", artistId),
    orderBy("startTime", "asc"),
    limit(100),
  ];
  if (status) {
    constraints.push(where("status", "==", status));
  }

  const q = query(collection(db, "slots"), ...constraints);
  const snap = await getDocs(q);
  return snap.docs.map((d) => normalizeDoc<AvailabilitySlot>(d.id, d.data()));
}

export async function getSlot(slotId: string): Promise<AvailabilitySlot | null> {
  const snap = await getDoc(doc(db, "slots", slotId));
  if (!snap.exists()) return null;
  return normalizeDoc<AvailabilitySlot>(snap.id, snap.data());
}

export async function createSlot(
  slot: Omit<AvailabilitySlot, "id">
): Promise<string> {
  const docRef = await addDoc(collection(db, "slots"), slot);
  return docRef.id;
}

export async function updateSlot(
  slotId: string,
  updates: Partial<AvailabilitySlot>
): Promise<void> {
  await updateDoc(doc(db, "slots", slotId), updates);
}

// ─── Trips ────────────────────────────────────────────────────────────────────

export async function getArtistTrips(
  artistId: string,
  after?: QueryDocumentSnapshot | null,
  pageSize = 50
): Promise<PageResult<Trip>> {
  const constraints: QueryConstraint[] = [
    where("artistId", "==", artistId),
    orderBy("startDate", "asc"),
    limit(pageSize),
  ];
  if (after) constraints.push(startAfter(after));
  const snap = await getDocs(query(collection(db, "trips"), ...constraints));
  const trips = snap.docs.map((d) => normalizeDoc<Trip>(d.id, d.data()));
  return { data: trips, hasMore: snap.docs.length === pageSize, lastDoc: snap.docs[snap.docs.length - 1] ?? null };
}

export async function createTrip(
  trip: Omit<Trip, "id">
): Promise<string> {
  const docRef = await addDoc(collection(db, "trips"), trip);
  return docRef.id;
}

/**
 * Fetches all public trips from any artist — used by the public map screen
 * to show travel pins across the globe.
 */
export async function getPublicTrips(): Promise<Trip[]> {
  const q = query(
    collection(db, "trips"),
    where("isPublic", "==", true),
    limit(200)
  );
  const snap = await getDocs(q);
  const trips = snap.docs.map((d) => normalizeDoc<Trip>(d.id, d.data()));
  return trips.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
}

// ─── Appointment Requests ─────────────────────────────────────────────────────

export async function getArtistAppointmentRequests(
  artistId: string,
  status?: AppointmentStatus
): Promise<AppointmentRequest[]> {
  const constraints: QueryConstraint[] = [
    where("artistId", "==", artistId),
  ];
  if (status) {
    constraints.push(where("status", "==", status));
  }

  const q = query(collection(db, "appointments"), ...constraints);
  const snap = await getDocs(q);
  const requests = snap.docs.map((d) => normalizeDoc<AppointmentRequest>(d.id, d.data()));
  return requests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getClientAppointments(
  clientId: string
): Promise<AppointmentRequest[]> {
  const q = query(
    collection(db, "appointments"),
    where("clientId", "==", clientId),
    orderBy("createdAt", "desc"),
    limit(100)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => normalizeDoc<AppointmentRequest>(d.id, d.data()));
}

export async function createAppointmentRequest(
  request: Omit<AppointmentRequest, "id" | "createdAt" | "updatedAt">
): Promise<string> {
  const slotRef = doc(db, "slots", request.slotId);
  const appointmentRef = doc(collection(db, "appointments"));

  await runTransaction(db, async (tx) => {
    const slotSnap = await tx.get(slotRef);

    if (!slotSnap.exists()) {
      throw new Error("Slot not found.");
    }
    if (slotSnap.data().status !== SlotStatus.AVAILABLE) {
      throw new Error("This slot is no longer available. Please choose another.");
    }

    // Both writes happen atomically — either both succeed or neither does.
    tx.set(appointmentRef, {
      ...request,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.update(slotRef, { status: SlotStatus.PENDING });
  });

  return appointmentRef.id;
}

export async function updateAppointmentStatus(
  requestId: string,
  status: AppointmentStatus,
  extraData?: Partial<AppointmentRequest>
): Promise<void> {
  await updateDoc(doc(db, "appointments", requestId), {
    status,
    updatedAt: serverTimestamp(),
    ...(status === AppointmentStatus.CONFIRMED
      ? { confirmedAt: serverTimestamp() }
      : {}),
    ...(status === AppointmentStatus.COMPLETED
      ? { completedAt: serverTimestamp() }
      : {}),
    ...extraData,
  });
}

// ─── Client Records (CRM) ─────────────────────────────────────────────────────

export async function getArtistClients(
  artistId: string,
  after?: QueryDocumentSnapshot | null,
  pageSize = PAGE_SIZE
): Promise<PageResult<ClientRecord>> {
  const constraints: QueryConstraint[] = [
    where("artistId", "==", artistId),
    orderBy("lastSessionDate", "desc"),
    limit(pageSize),
  ];
  if (after) {
    constraints.push(startAfter(after));
  }

  const q = query(collection(db, "clientRecords"), ...constraints);
  const snap = await getDocs(q);
  const records = snap.docs.map((d) => normalizeDoc<ClientRecord>(d.id, d.data()));
  return {
    data: records,
    hasMore: snap.docs.length === pageSize,
    lastDoc: snap.docs[snap.docs.length - 1] ?? null,
  };
}

export async function getClientRecord(
  artistId: string,
  clientId: string
): Promise<ClientRecord | null> {
  const q = query(
    collection(db, "clientRecords"),
    where("artistId", "==", artistId),
    where("clientId", "==", clientId),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return normalizeDoc<ClientRecord>(snap.docs[0].id, snap.docs[0].data());
}

export async function createClientRecord(
  record: Omit<ClientRecord, "id">
): Promise<string> {
  const docRef = await addDoc(collection(db, "clientRecords"), record);
  return docRef.id;
}

export async function updateClientRecord(
  recordId: string,
  updates: Partial<ClientRecord>
): Promise<void> {
  await updateDoc(doc(db, "clientRecords", recordId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function addMediaToClientRecord(
  recordId: string,
  media: ClientMediaItem
): Promise<void> {
  const { arrayUnion } = await import("firebase/firestore");
  await updateDoc(doc(db, "clientRecords", recordId), {
    mediaArchive: arrayUnion(media),
    updatedAt: serverTimestamp(),
  });
}

// ─── Conversations & Messages (Real-time) ─────────────────────────────────────

/**
 * 📖 onSnapshot is Firestore's real-time listener.
 * Unlike getDoc (one-time fetch), onSnapshot fires EVERY TIME the data changes.
 * Perfect for chat — messages appear instantly without polling.
 *
 * It returns an unsubscribe function — call it when the screen unmounts
 * to stop receiving updates (prevents memory leaks).
 */
export async function getConversation(
  conversationId: string
): Promise<Conversation | null> {
  const snap = await getDoc(doc(db, "conversations", conversationId));
  if (!snap.exists()) return null;
  return normalizeDoc<Conversation>(snap.id, snap.data());
}

export async function getOrCreateConversation(
  artistId: string,
  clientId: string,
  artistName: string,
  clientName: string,
  artistAvatarUrl: string | null,
  clientAvatarUrl: string | null
): Promise<string> {
  // Look for an existing conversation between this exact artist+client pair.
  const q = query(
    collection(db, "conversations"),
    where("artistId", "==", artistId),
    where("clientId", "==", clientId),
    limit(1)
  );
  const snap = await getDocs(q);
  if (!snap.empty) return snap.docs[0].id;

  // Create a new one
  const ref = await addDoc(collection(db, "conversations"), {
    artistId,
    clientId,
    artistName,
    clientName,
    artistAvatarUrl: artistAvatarUrl ?? null,
    clientAvatarUrl: clientAvatarUrl ?? null,
    channel: "in_app",
    lastMessage: "",
    lastMessageAt: serverTimestamp(),
    unreadCountArtist: 0,
    unreadCountClient: 0,
    externalThreadId: null,
    isArchived: false,
  });
  return ref.id;
}

export function subscribeToConversations(
  userId: string,
  role: "artist" | "client",
  onUpdate: (conversations: Conversation[]) => void
): () => void {
  const field = role === "artist" ? "artistId" : "clientId";
  const q = query(
    collection(db, "conversations"),
    where(field, "==", userId),
    where("isArchived", "==", false)
  );

  return onSnapshot(q, (snap) => {
    const conversations = snap.docs
      .map((d) => normalizeDoc<Conversation>(d.id, d.data()))
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
    onUpdate(conversations);
  });
}

/** How many recent messages a chat loads at first, and per "load earlier". */
export const MESSAGE_PAGE_SIZE = 50;

/**
 * Live listener on the newest `max` messages of a conversation. Long chats
 * used to download every message ever sent each time the screen opened;
 * now only the latest page comes down, and older pages on request.
 */
export function subscribeToMessages(
  conversationId: string,
  onUpdate: (messages: Message[], hasMore: boolean) => void,
  max: number = MESSAGE_PAGE_SIZE
): () => void {
  const q = query(
    collection(db, "conversations", conversationId, "messages"),
    orderBy("sentAt", "asc"),
    limitToLast(max)
  );

  return onSnapshot(q, (snap) => {
    const messages = snap.docs.map((d) =>
      normalizeDoc<Message>(d.id, d.data())
    );
    onUpdate(messages, snap.size >= max);
  });
}

/**
 * Live listener on the sketch messages only (sketches + approvals), so the
 * sketch version numbers stay right even when older messages are not loaded.
 * Sorted on the client to avoid needing a composite index.
 */
export function subscribeToSketchMessages(
  conversationId: string,
  onUpdate: (messages: Message[]) => void
): () => void {
  const q = query(
    collection(db, "conversations", conversationId, "messages"),
    where("kind", "in", ["sketch", "sketch_approval"])
  );
  return onSnapshot(q, (snap) => {
    const messages = snap.docs
      .map((d) => normalizeDoc<Message>(d.id, d.data()))
      .sort((a, b) => sentAtMs(a) - sentAtMs(b));
    onUpdate(messages);
  });
}

function sentAtMs(m: Message): number {
  // A just-sent message has no server time yet; it is the newest.
  return m.sentAt ? new Date(m.sentAt).getTime() : Number.MAX_SAFE_INTEGER;
}

export async function resetUnreadCount(
  conversationId: string,
  role: "artist" | "client"
): Promise<void> {
  const countField = role === "artist" ? "unreadCountArtist" : "unreadCountClient";
  const readAtField = role === "artist" ? "lastReadAtArtist" : "lastReadAtClient";
  await updateDoc(doc(db, "conversations", conversationId), {
    [countField]: 0,
    [readAtField]: serverTimestamp(),
  });
}

export async function sendMessage(
  conversationId: string,
  message: Omit<Message, "id" | "sentAt" | "deliveredAt">
): Promise<void> {
  // Add the message to the subcollection
  await addDoc(collection(db, "conversations", conversationId, "messages"), {
    ...message,
    sentAt: serverTimestamp(),
    deliveredAt: null,
  });

  // Update conversation's lastMessage for the inbox preview
  await updateDoc(doc(db, "conversations", conversationId), {
    lastMessage:
      message.kind === "sketch"
        ? i18n.t("sketch.preview", { version: message.sketchVersion })
        : message.kind === "sketch_approval"
        ? i18n.t("sketch.approvedPreview", { version: message.sketchVersion })
        : message.content || "📷 Photo",
    lastMessageAt: serverTimestamp(),
    // Increment unread count for the OTHER party
    ...(message.senderRole === "artist"
      ? { unreadCountClient: increment(1) }
      : { unreadCountArtist: increment(1) }),
  });
}

// ─── Typing Indicators ────────────────────────────────────────────────────────
//
// Each user's typing state is stored as a small doc in the subcollection:
//   conversations/{convId}/typing/{userId}  →  { role, updatedAt }
//
// Doc present + updatedAt < TYPING_STALE_MS ago  →  user is typing.
// Doc absent or stale  →  user stopped (or app crashed).

const TYPING_STALE_MS = 6_000;

/** Write or clear the current user's typing presence doc. */
export async function setTyping(
  conversationId: string,
  userId: string,
  role: "artist" | "client",
  isTyping: boolean
): Promise<void> {
  const ref = doc(db, "conversations", conversationId, "typing", userId);
  if (isTyping) {
    await setDoc(ref, { role, updatedAt: serverTimestamp() });
  } else {
    await deleteDoc(ref);
  }
}

/** Subscribe to whether the OTHER party is currently typing. */
export function subscribeToTyping(
  conversationId: string,
  currentUserId: string,
  onUpdate: (isTyping: boolean) => void
): () => void {
  return onSnapshot(
    collection(db, "conversations", conversationId, "typing"),
    (snap) => {
      const now = Date.now();
      const isTyping = snap.docs.some((d) => {
        if (d.id === currentUserId) return false;
        const ts = d.data().updatedAt as Timestamp | null;
        if (!ts?.toMillis) return false;
        return now - ts.toMillis() < TYPING_STALE_MS;
      });
      onUpdate(isTyping);
    }
  );
}

// ─── Reviews ──────────────────────────────────────────────────────────────────

/**
 * Submits a review for a completed appointment.
 *
 * 📚 LESSON: We do two writes atomically to keep the artist profile's
 * averageRating in sync without needing a Cloud Function. This is fine
 * at small scale — at large scale you'd move the recalculation server-side.
 *
 * Steps:
 * 1. Create the review document in "reviews" collection
 * 2. Read existing stats to recalculate average
 * 3. Update the artist's stats.averageRating and stats.reviewCount
 */
export async function createReview(
  review: Omit<Review, "id" | "createdAt">
): Promise<string> {
  // Deterministic ID: one review per (clientId, appointmentId).
  // A second attempt becomes an update(), which Firestore rules block — free
  // server-side duplicate prevention without an extra read.
  const reviewId = `${review.clientId}_${review.appointmentId}`;
  const reviewRef = doc(db, "reviews", reviewId);
  const artistRef = doc(db, "users", review.artistId);

  await runTransaction(db, async (tx) => {
    const artistSnap = await tx.get(artistRef);

    // Write the review atomically with the rating update so neither can succeed
    // independently (prevents stale-read race conditions on averageRating).
    tx.set(reviewRef, { ...review, createdAt: serverTimestamp() });

    if (artistSnap.exists()) {
      const data = artistSnap.data();
      const currentCount = data.stats?.reviewCount ?? 0;
      const currentAvg = data.stats?.averageRating ?? 0;
      const newCount = currentCount + 1;
      const newAvg = ((currentAvg * currentCount) + review.rating) / newCount;

      tx.update(artistRef, {
        "stats.averageRating": Math.round(newAvg * 10) / 10,
        "stats.reviewCount": newCount,
        updatedAt: serverTimestamp(),
      });
    }
  });

  return reviewId;
}

export async function getArtistReviews(artistId: string): Promise<Review[]> {
  const q = query(
    collection(db, "reviews"),
    where("artistId", "==", artistId),
    where("isPublic", "==", true),
    limit(50)
  );
  const snap = await getDocs(q);
  const reviews = snap.docs.map((d) => normalizeDoc<Review>(d.id, d.data()));
  return reviews.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function hasClientReviewedAppointment(
  clientId: string,
  appointmentId: string
): Promise<boolean> {
  const q = query(
    collection(db, "reviews"),
    where("clientId", "==", clientId),
    where("appointmentId", "==", appointmentId),
    limit(1)
  );
  const snap = await getDocs(q);
  return !snap.empty;
}

export interface LeaderboardEntry {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  level: number;
  totalXP: number;
  badgeCount: number;
}

export async function getLeaderboard(topN = 20): Promise<LeaderboardEntry[]> {
  const q = query(
    collection(db, "users"),
    where("role", "==", "artist"),
    orderBy("gamification.totalXP", "desc"),
    limit(topN)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data() as ArtistProfile;
    return {
      id: d.id,
      displayName: data.displayName,
      avatarUrl: data.avatarUrl ?? null,
      level: data.gamification.level,
      totalXP: data.gamification.totalXP,
      badgeCount: data.gamification.badges.length,
    };
  });
}

// ─── Body map (concept A) ─────────────────────────────────────────────────────

/** Most recent public portfolio posts across all artists (for the body map). */
export async function getRecentPublicPosts(max = 200): Promise<PortfolioPost[]> {
  const snap = await getDocs(
    query(collection(db, "portfolioPosts"), where("isPublic", "==", true), orderBy("createdAt", "desc"), limit(max))
  );
  return snap.docs.map((d) => normalizeDoc<PortfolioPost>(d.id, d.data()));
}
