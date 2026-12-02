/**
 * Security rules tests (Firestore + Storage), run against the emulators:
 *
 *   npm run test:rules
 *
 * Each test is an attack we want refused, or a normal app action that must
 * keep working after the hardening.
 */
import { test, before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc, getDoc, setDoc, updateDoc, writeBatch, collection, query, where, getDocs, increment, deleteField,
} from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";

let env;
const ARTIST = "artist1";
const CLIENT = "client1";
const OTHER = "other1";

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-inkflow-rules",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
    storage: { rules: readFileSync("storage.rules", "utf8"), host: "127.0.0.1", port: 9199 },
  });
});
after(async () => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users", ARTIST), {
      id: ARTIST, role: "artist", isAcceptingRequests: true, displayName: "Ana",
      stats: { reviewCount: 0, averageRating: null },
    });
    await setDoc(doc(db, "clientProfiles", CLIENT), { id: CLIENT, role: "client", displayName: "Rita" });
    await setDoc(doc(db, "clientProfiles", OTHER), { id: OTHER, role: "client", displayName: "Eve" });
    await setDoc(doc(db, "slots", "slot1"), { artistId: ARTIST, status: "available" });
    await setDoc(doc(db, "appointments", "apptConfirmed"), {
      artistId: ARTIST, clientId: CLIENT, status: "confirmed", depositPaid: false, depositAmount: 50, slotId: "",
    });
    await setDoc(doc(db, "appointments", "apptDone"), {
      artistId: ARTIST, clientId: CLIENT, status: "completed", depositPaid: true, slotId: "",
    });
    await setDoc(doc(db, "portfolioPosts", "post1"), { artistId: ARTIST, isPublic: true, likeCount: 3 });
    await setDoc(doc(db, "conversations", "conv1"), { artistId: ARTIST, clientId: CLIENT });
    await setDoc(doc(db, "reviews", "private1"), { artistId: ARTIST, clientId: OTHER, isPublic: false });
    await setDoc(doc(db, "userSecrets", ARTIST), { googleCalendar: { refreshToken: "x" } });
    await setDoc(doc(db, "pushTokens", ARTIST), { tokens: ["ExponentPushToken[abc]"] });
  });
});

const as = (uid) => env.authenticatedContext(uid).firestore();

const request = (over = {}) => ({
  slotId: "", artistId: ARTIST, clientId: CLIENT, clientName: "Rita", clientAvatarUrl: null,
  status: "requested", tattooDescription: "A fox", tattooStyle: null, referenceImageUrls: [],
  bodyPlacement: "arm", estimatedSizeCm: 10, budget: 200, currency: "EUR", preferredChannel: "in_app",
  clientNotes: "", artistNotes: "", depositPaid: false, depositAmount: null, confirmedAt: null,
  completedAt: null, ...over,
});

// ─── Appointments ─────────────────────────────────────────────────────────────

test("client can send a normal booking request", async () => {
  await assertSucceeds(setDoc(doc(as(CLIENT), "appointments", "new1"), request()));
});

test("client cannot fake a paid deposit or a Stripe payment", async () => {
  const db = as(CLIENT);
  await assertFails(setDoc(doc(db, "appointments", "x1"), request({ depositPaid: true })));
  await assertFails(setDoc(doc(db, "appointments", "x2"), request({ status: "deposit_paid" })));
  await assertFails(setDoc(doc(db, "appointments", "x3"), request({ stripePaymentIntentId: "pi_123" })));
  await assertFails(setDoc(doc(db, "appointments", "x4"), request({ cancellationWindowHours: 0 })));
});

test("client cannot book on behalf of someone else", async () => {
  await assertFails(setDoc(doc(as(OTHER), "appointments", "x5"), request()));
});

test("request + slot hold in one write works; holding a slot alone does not", async () => {
  const db = as(CLIENT);
  const batch = writeBatch(db);
  batch.set(doc(db, "appointments", "r1"), request({ slotId: "slot1" }));
  batch.update(doc(db, "slots", "slot1"), { status: "pending", pendingRequestId: "r1" });
  await assertSucceeds(batch.commit());

  await env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), "slots", "slot2"), { artistId: ARTIST, status: "available" }));
  await assertFails(updateDoc(doc(as(OTHER), "slots", "slot2"), { status: "pending" }));
  await assertFails(updateDoc(doc(as(OTHER), "slots", "slot2"), { status: "pending", pendingRequestId: "r1" }));
});

test("client can cancel an open booking but not a completed one", async () => {
  const db = as(CLIENT);
  await assertSucceeds(updateDoc(doc(db, "appointments", "apptConfirmed"), { status: "cancelled_by_client" }));
  await assertFails(updateDoc(doc(db, "appointments", "apptDone"), { status: "cancelled_by_client" }));
});

test("artist can confirm and ask for a deposit, but not mark it paid", async () => {
  const db = as(ARTIST);
  await assertSucceeds(updateDoc(doc(db, "appointments", "apptConfirmed"), { depositAmount: 60 }));
  await assertFails(updateDoc(doc(db, "appointments", "apptConfirmed"), { depositPaid: true }));
  await assertFails(updateDoc(doc(db, "appointments", "apptConfirmed"), { status: "deposit_paid" }));
  await assertFails(updateDoc(doc(db, "appointments", "apptDone"), { depositAmount: 1 }));
});

// ─── Profiles and private data ────────────────────────────────────────────────

test("artist cannot edit their own rating or verified badge", async () => {
  const db = as(ARTIST);
  await assertFails(updateDoc(doc(db, "users", ARTIST), { "stats.averageRating": 5 }));
  await assertFails(updateDoc(doc(db, "users", ARTIST), { isVerified: true }));
  await assertSucceeds(updateDoc(doc(db, "users", ARTIST), { bio: "Hello" }));
});

test("new profiles can't start verified or with deposits on", async () => {
  await assertFails(setDoc(doc(as("new1"), "users", "new1"), { id: "new1", role: "artist", isVerified: true }));
  await assertFails(setDoc(doc(as("new2"), "users", "new2"), { id: "new2", role: "artist", depositsEnabled: true }));
  await assertFails(setDoc(doc(as("new3"), "users", "new3"), { id: "new3", role: "admin" }));
  await assertSucceeds(setDoc(doc(as("new4"), "users", "new4"), {
    id: "new4", role: "artist", isVerified: false, stats: { reviewCount: 0, averageRating: null },
    gamification: { totalXP: 0, badges: [] },
  }));
});

test("artist profiles never gain a login email", async () => {
  await assertFails(setDoc(doc(as("new5"), "users", "new5"), { id: "new5", role: "artist", email: "a@b.pt" }));
  await assertFails(setDoc(doc(as("new6"), "users", "new6"), {
    id: "new6", role: "artist", integrations: { email: { connected: false, address: "a@b.pt" } },
  }));
  await assertFails(updateDoc(doc(as(ARTIST), "users", ARTIST), { email: "a@b.pt" }));
  // An older profile that still has one can drop it
  await env.withSecurityRulesDisabled((ctx) =>
    updateDoc(doc(ctx.firestore(), "users", ARTIST), { email: "old@b.pt" }));
  await assertSucceeds(updateDoc(doc(as(ARTIST), "users", ARTIST), { email: deleteField() }));
});

test("nobody reads someone else's OAuth tokens or push tokens", async () => {
  await assertFails(getDoc(doc(as(CLIENT), "userSecrets", ARTIST)));
  await assertFails(getDoc(doc(as(ARTIST), "userSecrets", ARTIST)));
  await assertFails(getDoc(doc(as(CLIENT), "pushTokens", ARTIST)));
  await assertSucceeds(getDoc(doc(as(ARTIST), "pushTokens", ARTIST)));
  await assertSucceeds(setDoc(doc(as(CLIENT), "pushTokens", CLIENT), { tokens: ["ExponentPushToken[x]"] }));
  await assertFails(setDoc(doc(as(CLIENT), "pushTokens", ARTIST), { tokens: [] }));
});

// ─── Likes ────────────────────────────────────────────────────────────────────

test("likeCount moves by one only together with your own like", async () => {
  const db = as(CLIENT);
  await assertFails(updateDoc(doc(db, "portfolioPosts", "post1"), { likeCount: 9999 }));
  await assertFails(updateDoc(doc(db, "portfolioPosts", "post1"), { likeCount: increment(1) }));
  const batch = writeBatch(db);
  batch.set(doc(db, "portfolioLikes", `post1__${CLIENT}`), { postId: "post1", userId: CLIENT });
  batch.update(doc(db, "portfolioPosts", "post1"), { likeCount: increment(1) });
  await assertSucceeds(batch.commit());
});

// ─── Reviews ──────────────────────────────────────────────────────────────────

const review = (appointmentId, over = {}) => ({
  artistId: ARTIST, clientId: CLIENT, clientName: "Rita", clientAvatarUrl: null, appointmentId,
  rating: 5, comment: "Great", tattooStyle: null, bodyPlacement: null, isPublic: true, ...over,
});

test("only the client of a completed session can review it", async () => {
  await assertSucceeds(setDoc(doc(as(CLIENT), "reviews", `${CLIENT}_apptDone`), review("apptDone")));
  await assertFails(setDoc(doc(as(CLIENT), "reviews", `${CLIENT}_apptConfirmed`), review("apptConfirmed")));
  await assertFails(setDoc(doc(as(OTHER), "reviews", `${OTHER}_apptDone`), review("apptDone", { clientId: OTHER })));
});

test("private reviews can't be listed by others", async () => {
  const db = as(CLIENT);
  await assertFails(getDocs(query(collection(db, "reviews"), where("artistId", "==", ARTIST))));
  await assertSucceeds(getDocs(query(collection(db, "reviews"), where("artistId", "==", ARTIST), where("isPublic", "==", true))));
  await assertSucceeds(getDocs(query(collection(db, "reviews"), where("clientId", "==", CLIENT))));
});

// ─── Conversations & CRM ──────────────────────────────────────────────────────

test("a participant can't swap who is in a conversation", async () => {
  await assertFails(updateDoc(doc(as(CLIENT), "conversations", "conv1"), { artistId: OTHER }));
  await assertSucceeds(updateDoc(doc(as(CLIENT), "conversations", "conv1"), { lastMessage: "hi" }));
});

test("artists can create their own client records, nobody else's", async () => {
  await assertSucceeds(setDoc(doc(as(ARTIST), "clientRecords", "rec1"), { artistId: ARTIST, clientId: CLIENT }));
  await assertFails(setDoc(doc(as(CLIENT), "clientRecords", "rec2"), { artistId: CLIENT, clientId: CLIENT }));
  await assertFails(getDoc(doc(as(CLIENT), "clientRecords", "rec1")));
});

// ─── Storage ──────────────────────────────────────────────────────────────────

const bytes = new Uint8Array([1, 2, 3]);

test("storage refuses SVG and other non-photo types", async () => {
  const st = env.authenticatedContext(ARTIST).storage();
  await assertFails(uploadBytes(ref(st, `portfolio/${ARTIST}/x.svg`), bytes, { contentType: "image/svg+xml" }));
  await assertSucceeds(uploadBytes(ref(st, `portfolio/${ARTIST}/x.jpg`), bytes, { contentType: "image/jpeg" }));
});

test("chat media is only for the two people in the conversation", async () => {
  await assertSucceeds(uploadBytes(ref(env.authenticatedContext(CLIENT).storage(), "messages/conv1/a.jpg"), bytes, { contentType: "image/jpeg" }));
  await assertFails(uploadBytes(ref(env.authenticatedContext(OTHER).storage(), "messages/conv1/b.jpg"), bytes, { contentType: "image/jpeg" }));
});

test("booking references upload to the client's own folder only", async () => {
  await assertSucceeds(uploadBytes(ref(env.authenticatedContext(CLIENT).storage(), `appointmentRefs/${CLIENT}/r.jpg`), bytes, { contentType: "image/jpeg" }));
  await assertFails(uploadBytes(ref(env.authenticatedContext(OTHER).storage(), `appointmentRefs/${CLIENT}/r.jpg`), bytes, { contentType: "image/jpeg" }));
});
