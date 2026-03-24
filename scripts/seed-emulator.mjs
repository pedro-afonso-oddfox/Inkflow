/**
 * seed-emulator.mjs — Seed the local Firebase Emulator with test data for Maestro E2E flows.
 *
 * Run with: node scripts/seed-emulator.mjs
 *
 * What it does:
 *   1. Clears all existing data in the emulator (so every test run is hermetic).
 *   2. Creates Firebase Auth users for the pre-existing test accounts.
 *      (test.artist.new / test.client.new are NOT created — flows 02/03 register them fresh.)
 *   3. Seeds Firestore collections:
 *      - users/{artistUid}      — artist profile (Alex Reyes)
 *      - clientProfiles/{clientUid} — client profile (Jamie Lee)
 *      - slots/{slotId}         — one future available slot for flow 07 to book
 *      - conversations/{convId} — a seeded conversation for flow 12 inbox testing
 *      - conversations/{convId}/messages/{msgId} — a seeded message
 *
 * Data structure mirrors the production models in src/types/models.ts and the
 * collection paths used in src/services/firebase/firestore.ts / auth.ts.
 *
 * IMPORTANT: Set emulator env vars BEFORE importing firebase-admin so the SDK
 * picks them up during module initialisation.
 */

// ── 1. Point the Admin SDK at the local emulator ──────────────────────────────
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";

// ── 2. Imports ─────────────────────────────────────────────────────────────────
import admin from "firebase-admin";

// ── 3. Initialise Admin SDK (no credentials needed against emulator) ───────────
admin.initializeApp({ projectId: "inkflow-55568" });

const auth = admin.auth();
const db = admin.firestore();

// ── 4. Shared data shapes (match src/types/models.ts exactly) ─────────────────

const defaultIntegrations = {
  whatsapp: { connected: false, phoneNumber: null, accessToken: null },
  instagram: { connected: false, userId: null, accessToken: null, pageId: null },
  tiktok: { connected: false, userId: null, accessToken: null },
  googleCalendar: { connected: false, calendarId: null, refreshToken: null },
  googleChat: { connected: false, spaceId: null, webhookUrl: null },
  email: { connected: false, address: null, smtpConfigured: false },
};

const defaultArtistGamification = {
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
};

const defaultArtistStats = {
  totalAppointments: 0,
  completedAppointments: 0,
  cancelledAppointments: 0,
  averageRating: null,
  reviewCount: 0,
  repeatClientPercentage: 0,
  totalEarnings: 0,
  profileViewCount: 0,
};

// ── 5. Clear existing emulator data ───────────────────────────────────────────

async function clearEmulatorData() {
  console.log("Clearing existing emulator data...");

  // Delete all Auth users
  let pageToken;
  do {
    const listResult = await auth.listUsers(1000, pageToken);
    const uids = listResult.users.map((u) => u.uid);
    if (uids.length > 0) {
      await auth.deleteUsers(uids);
      console.log(`  Deleted ${uids.length} Auth user(s)`);
    }
    pageToken = listResult.pageToken;
  } while (pageToken);

  // Clear Firestore collections used by the test flows
  const collections = [
    "users",
    "clientProfiles",
    "slots",
    "appointments",
    "conversations",
    "trips",
    "portfolioPosts",
    "clientRecords",
    "reviews",
  ];

  for (const col of collections) {
    const snap = await db.collection(col).get();
    if (snap.empty) continue;

    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    console.log(`  Cleared ${snap.size} doc(s) from '${col}'`);

    // Delete subcollections for conversations (messages)
    if (col === "conversations") {
      for (const convDoc of snap.docs) {
        const msgsSnap = await convDoc.ref.collection("messages").get();
        if (!msgsSnap.empty) {
          const msgBatch = db.batch();
          msgsSnap.docs.forEach((m) => msgBatch.delete(m.ref));
          await msgBatch.commit();
          console.log(`  Cleared ${msgsSnap.size} message(s) from conversation '${convDoc.id}'`);
        }
      }
    }
  }

  console.log("Emulator data cleared.\n");
}

// ── 6. Create Auth users ───────────────────────────────────────────────────────

async function createAuthUser(email, password, displayName) {
  const user = await auth.createUser({
    email,
    password,
    displayName,
    emailVerified: true,
  });
  console.log(`  Created Auth user: ${email} (${user.uid})`);
  return user.uid;
}

// ── 7. Seed Firestore documents ────────────────────────────────────────────────

async function seedArtistProfile(uid) {
  const now = admin.firestore.Timestamp.now();

  // Slot starts 30 days from now so it is always in the future
  const slotStart = new Date();
  slotStart.setDate(slotStart.getDate() + 30);
  slotStart.setHours(10, 0, 0, 0);
  const slotEnd = new Date(slotStart);
  slotEnd.setHours(18, 0, 0, 0);

  // Artist profile — matches ArtistProfile interface + seed-artists.mjs field names
  const artistProfile = {
    id: uid,
    email: "test.artist@inkflow.test",
    displayName: "Alex Reyes",
    avatarUrl: null,
    role: "artist",
    bio: "Blackwork and geometric specialist based in New York. 10+ years creating bold, precise designs.",
    styles: ["blackwork", "geometric", "dotwork"],
    priceRangeMin: 150,
    priceRangeMax: 500,
    currency: "USD",
    instagramHandle: "alex.tattoos",
    tiktokHandle: null,
    websiteUrl: null,
    baseCity: "New York",
    baseCountry: "US",
    baseCoordinates: { latitude: 40.7128, longitude: -74.006 },
    isAcceptingRequests: true,
    portfolioImageUrls: [],
    coverImageUrl: null,
    googleCalendarId: null,
    integrations: defaultIntegrations,
    gamification: defaultArtistGamification,
    stats: defaultArtistStats,
    isVerified: true,
    slug: "alex_reyes_tattoo",
    fcmTokens: [],
    timezone: "America/New_York",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("users").doc(uid).set(artistProfile);
  console.log(`  Seeded artist profile: Alex Reyes (${uid})`);

  // Availability slot — top-level "slots" collection, keyed by artistId (see firestore.ts)
  const slotRef = db.collection("slots").doc();
  const slotDoc = {
    artistId: uid,
    tripId: null,
    startTime: admin.firestore.Timestamp.fromDate(slotStart),
    endTime: admin.firestore.Timestamp.fromDate(slotEnd),
    durationMinutes: 480,
    status: "available",
    location: {
      city: "New York",
      country: "US",
      studioName: "Ink & Iron Studio",
      coordinates: { latitude: 40.7128, longitude: -74.006 },
      address: "123 Broadway, New York, NY 10001",
      isVirtual: false,
    },
    sessionType: "full_day",
    depositRequired: 100,
    notes: "Full day session — bring reference images.",
    googleCalendarEventId: null,
  };

  await slotRef.set(slotDoc);
  console.log(`  Seeded slot: ${slotRef.id} (startTime: ${slotStart.toDateString()})`);

  return { slotId: slotRef.id };
}

async function seedClientProfile(uid) {
  const now = admin.firestore.Timestamp.now();

  const clientProfile = {
    id: uid,
    email: "test.client@inkflow.test",
    displayName: "Jamie Lee",
    avatarUrl: null,
    role: "client",
    phone: null,
    preferredStyles: ["realism", "blackwork"],
    gamification: {
      loyaltyPoints: 0,
      level: 1,
      badges: [],
      visitCount: 0,
      referralCount: 0,
    },
    connectedArtistIds: [],
    fcmTokens: [],
    timezone: "America/New_York",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection("clientProfiles").doc(uid).set(clientProfile);
  console.log(`  Seeded client profile: Jamie Lee (${uid})`);
}

async function seedAppointmentRequest(artistUid, clientUid, slotId) {
  const now = admin.firestore.Timestamp.now();

  const apptRef = db.collection("appointments").doc();
  await apptRef.set({
    slotId,
    artistId: artistUid,
    clientId: clientUid,
    clientName: "Jamie Lee",
    clientAvatarUrl: null,
    status: "requested",
    tattooDescription: "Geometric sleeve, blackwork style",
    tattooStyle: "geometric",
    referenceImageUrls: [],
    bodyPlacement: "Forearm",
    estimatedSizeInches: null,
    budget: null,
    preferredChannel: "in_app",
    clientNotes: "Looking forward to it!",
    artistNotes: "",
    depositPaid: false,
    depositAmount: null,
    confirmedAt: null,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  console.log(`  Seeded appointment request: ${apptRef.id}`);
}

async function seedConversation(artistUid, clientUid) {
  const now = admin.firestore.Timestamp.now();

  // Conversation — top-level "conversations" collection (see firestore.ts)
  const convRef = db.collection("conversations").doc();
  const convDoc = {
    artistId: artistUid,
    clientId: clientUid,
    artistName: "Alex Reyes",
    clientName: "Jamie Lee",
    artistAvatarUrl: null,
    clientAvatarUrl: null,
    channel: "in_app",
    lastMessage: "Looking forward to our session!",
    lastMessageAt: now,
    unreadCountArtist: 1,
    unreadCountClient: 0,
    externalThreadId: null,
    isArchived: false,
  };

  await convRef.set(convDoc);
  console.log(`  Seeded conversation: ${convRef.id}`);

  // Seed one message in the subcollection (flow 12 inbox test)
  const msgRef = convRef.collection("messages").doc();
  await msgRef.set({
    conversationId: convRef.id,
    senderId: clientUid,
    senderRole: "client",
    content: "Looking forward to our session!",
    mediaUrls: [],
    channel: "in_app",
    externalMessageId: null,
    isRead: false,
    sentAt: now,
    deliveredAt: null,
  });
  console.log(`  Seeded message: ${msgRef.id}`);
}

// ── 8. Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=== InkFlow Emulator Seed ===\n");

  await clearEmulatorData();

  console.log("Creating Auth users...");
  const artistUid = await createAuthUser(
    "test.artist@inkflow.test",
    "TestPass123!",
    "Alex Reyes"
  );
  const clientUid = await createAuthUser(
    "test.client@inkflow.test",
    "TestPass123!",
    "Jamie Lee"
  );
  console.log();

  console.log("Seeding Firestore...");
  const { slotId } = await seedArtistProfile(artistUid);
  await seedClientProfile(clientUid);
  await seedAppointmentRequest(artistUid, clientUid, slotId);
  await seedConversation(artistUid, clientUid);
  console.log();

  console.log("=== Seed complete ===");
  console.log(`  Artist UID : ${artistUid}`);
  console.log(`  Client UID : ${clientUid}`);
  console.log(
    "\n  Note: test.artist.new@inkflow.test and test.client.new@inkflow.test"
  );
  console.log("  are NOT pre-created — flows 02/03 register them fresh.");

  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
