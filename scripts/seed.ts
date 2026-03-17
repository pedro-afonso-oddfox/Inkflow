/**
 * DATABASE SEED SCRIPT  (REST API version — no browser required)
 *
 * HOW TO RUN:
 *   npx ts-node scripts/seed.ts
 *
 * Test accounts created:
 *   Artists:
 *     mario@inkflow.test / test123456  (Blackwork + Geometric, São Paulo)
 *     yuki@inkflow.test  / test123456  (Japanese + Realism, Tokyo)
 *     sofia@inkflow.test / test123456  (Watercolor + Minimalist, Berlin)
 *   Clients:
 *     alex@inkflow.test  / test123456
 *     jamie@inkflow.test / test123456
 */

/* eslint-disable @typescript-eslint/no-var-requires */
const path = require("path");
require("dotenv").config({ path: path.resolve(process.cwd(), ".env.local") });

const API_KEY  = process.env.EXPO_PUBLIC_FIREBASE_API_KEY!;
const PROJECT  = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID!;

const AUTH_URL      = `https://identitytoolkit.googleapis.com/v1`;
const FIRESTORE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

// ─── REST helpers ──────────────────────────────────────────────────────────────

async function post(url: string, body: object, token?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  return res.json() as Promise<any>;
}

async function patch(url: string, body: object, token: string) {
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return res.json() as Promise<any>;
}

// ─── Firebase Identity Toolkit helpers ───────────────────────────────────────

async function createOrSignIn(email: string, password: string, displayName: string) {
  // Try creating account
  const created = await post(`${AUTH_URL}/accounts:signUp?key=${API_KEY}`, {
    email, password, displayName, returnSecureToken: true,
  });
  if (created.idToken) {
    // Update displayName
    await post(`${AUTH_URL}/accounts:update?key=${API_KEY}`, {
      idToken: created.idToken, displayName, returnSecureToken: true,
    });
    console.log(`  ✓ Created auth user: ${email}`);
    return { uid: created.localId, token: created.idToken };
  }
  if (created.error?.message === "EMAIL_EXISTS") {
    const signed = await post(`${AUTH_URL}/accounts:signInWithPassword?key=${API_KEY}`, {
      email, password, returnSecureToken: true,
    });
    console.log(`  → Already exists, signed in: ${email}`);
    return { uid: signed.localId, token: signed.idToken };
  }
  throw new Error(`Auth error for ${email}: ${JSON.stringify(created.error)}`);
}

// ─── Firestore helpers ────────────────────────────────────────────────────────

/** Convert a plain JS object to Firestore REST API "fields" format */
function toFields(obj: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    fields[k] = toValue(v);
  }
  return fields;
}

function toValue(v: any): any {
  if (v === null || v === undefined)   return { nullValue: null };
  if (typeof v === "boolean")          return { booleanValue: v };
  if (typeof v === "number")           return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string")           return { stringValue: v };
  if (v instanceof Date)               return { timestampValue: v.toISOString() };
  if (Array.isArray(v))                return { arrayValue: { values: v.map(toValue) } };
  if (typeof v === "object")           return { mapValue: { fields: toFields(v) } };
  return { nullValue: null };
}

async function setDocument(collection: string, docId: string, data: object, token: string) {
  const url = `${FIRESTORE_URL}/${collection}/${docId}`;
  const res = await patch(url, { fields: toFields(data as any) }, token);
  if (res.error) throw new Error(`Firestore set error: ${JSON.stringify(res.error)}`);
  return res;
}

async function addDocument(collection: string, data: object, token: string) {
  const url = `${FIRESTORE_URL}/${collection}`;
  const res = await post(url, { fields: toFields(data as any) }, token);
  if (res.error) throw new Error(`Firestore add error: ${JSON.stringify(res.error)}`);
  return res.name?.split("/").pop() as string;
}

async function docExists(collection: string, docId: string, token: string): Promise<boolean> {
  const res = await fetch(`${FIRESTORE_URL}/${collection}/${docId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return false;
  const json = await res.json() as any;
  return !json.error;
}

// ─── Data helpers ─────────────────────────────────────────────────────────────

function daysFromNow(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function hoursFromNow(days: number, hour: number) {
  const d = daysFromNow(days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").substring(0, 30);
}

// ─── Artist data ──────────────────────────────────────────────────────────────

const ARTISTS = [
  {
    email: "mario@inkflow.test",
    password: "test123456",
    displayName: "Mario Santos",
    bio: "Blackwork and geometric specialist from São Paulo. 8 years tattooing, traveling internationally every quarter.",
    styles: ["blackwork", "geometric", "dotwork"],
    baseCity: "São Paulo",
    baseCountry: "Brazil",
    priceRangeMin: 150,
    priceRangeMax: 800,
    currency: "USD",
    instagramHandle: "mario.ink",
    isVerified: true,
    portfolioImageUrls: [
      "https://images.unsplash.com/photo-1542891873-b247c3e64de3?w=400",
      "https://images.unsplash.com/photo-1590246814883-57c511e8f2ac?w=400",
      "https://images.unsplash.com/photo-1604076913837-52ab5629fde9?w=400",
    ],
    coverImageUrl: "https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?w=800",
    stats: { totalAppointments: 342, completedAppointments: 318, cancelledAppointments: 12, averageRating: 4.9, reviewCount: 87, repeatClientPercentage: 62, totalEarnings: 0, profileViewCount: 4210 },
  },
  {
    email: "yuki@inkflow.test",
    password: "test123456",
    displayName: "Yuki Tanaka",
    bio: "Japanese traditional and realism artist based in Tokyo. Trained under master Hiroshi Nakamura for 5 years.",
    styles: ["japanese", "realism", "traditional"],
    baseCity: "Tokyo",
    baseCountry: "Japan",
    priceRangeMin: 200,
    priceRangeMax: 1200,
    currency: "USD",
    instagramHandle: "yuki.tattoo.jp",
    isVerified: true,
    portfolioImageUrls: [
      "https://images.unsplash.com/photo-1567177662154-dfeb4c93b6ae?w=400",
      "https://images.unsplash.com/photo-1611501275019-9b5cda994e8d?w=400",
      "https://images.unsplash.com/photo-1563201515-adbe35c669c5?w=400",
    ],
    coverImageUrl: "https://images.unsplash.com/photo-1490750967868-88df5691cc56?w=800",
    stats: { totalAppointments: 510, completedAppointments: 498, cancelledAppointments: 5, averageRating: 5.0, reviewCount: 203, repeatClientPercentage: 78, totalEarnings: 0, profileViewCount: 9800 },
  },
  {
    email: "sofia@inkflow.test",
    password: "test123456",
    displayName: "Sofia Mueller",
    bio: "Watercolour and fine-line artist in Berlin. I love turning your ideas into soft, dreamy pieces.",
    styles: ["watercolor", "minimalist", "neo_traditional"],
    baseCity: "Berlin",
    baseCountry: "Germany",
    priceRangeMin: 100,
    priceRangeMax: 600,
    currency: "EUR",
    instagramHandle: "sofia.waterink",
    isVerified: false,
    portfolioImageUrls: [
      "https://images.unsplash.com/photo-1572459031695-5484a01dc5d9?w=400",
      "https://images.unsplash.com/photo-1536896407451-6e3dd976edd7?w=400",
      "https://images.unsplash.com/photo-1495121553079-4c61bcce1894?w=400",
    ],
    coverImageUrl: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800",
    stats: { totalAppointments: 98, completedAppointments: 90, cancelledAppointments: 4, averageRating: 4.7, reviewCount: 31, repeatClientPercentage: 45, totalEarnings: 0, profileViewCount: 1540 },
  },
];

const CLIENTS = [
  { email: "alex@inkflow.test",  password: "test123456", displayName: "Alex Rivera", preferredStyles: ["blackwork", "geometric"], phone: "+1 555 000 1111" },
  { email: "jamie@inkflow.test", password: "test123456", displayName: "Jamie Chen",  preferredStyles: ["japanese", "watercolor"],   phone: "+1 555 000 2222" },
];

// ─── Seeding functions ────────────────────────────────────────────────────────

async function seedArtist(data: (typeof ARTISTS)[0]) {
  console.log(`\nSeeding artist: ${data.displayName}`);
  const { uid, token } = await createOrSignIn(data.email, data.password, data.displayName);

  if (await docExists("users", uid, token)) {
    console.log("  → Firestore doc already exists, skipping profile");
  } else {
    const profile = {
      id: uid,
      email: data.email,
      displayName: data.displayName,
      avatarUrl: data.portfolioImageUrls[0],
      role: "artist",
      createdAt: new Date(),
      updatedAt: new Date(),
      fcmTokens: [] as string[],
      timezone: "UTC",
      bio: data.bio,
      styles: data.styles,
      priceRangeMin: data.priceRangeMin,
      priceRangeMax: data.priceRangeMax,
      currency: data.currency,
      instagramHandle: data.instagramHandle,
      tiktokHandle: null as null,
      websiteUrl: null as null,
      baseCity: data.baseCity,
      baseCountry: data.baseCountry,
      baseCoordinates: null as null,
      isAcceptingRequests: true,
      portfolioImageUrls: data.portfolioImageUrls,
      coverImageUrl: data.coverImageUrl,
      googleCalendarId: null as null,
      integrations: {
        whatsapp: { connected: false, phoneNumber: null, accessToken: null },
        instagram: { connected: true, userId: `ig_${uid.slice(0, 8)}`, accessToken: null, pageId: null },
        tiktok: { connected: false, userId: null, accessToken: null },
        googleCalendar: { connected: false, calendarId: null, refreshToken: null },
        googleChat: { connected: false, spaceId: null, webhookUrl: null },
        email: { connected: true, address: data.email, smtpConfigured: false },
      },
      gamification: {
        level: Math.floor(data.stats.completedAppointments / 20) + 1,
        currentXP: (data.stats.completedAppointments * 150) % 500,
        totalXP: data.stats.completedAppointments * 150,
        xpToNextLevel: 500,
        badges: [] as any[],
        streaks: { postingStreak: 7, longestPostingStreak: 42, bookingStreak: 3, lastPostDate: null, lastBookingDate: null },
        leaderboardRank: null as null,
      },
      stats: data.stats,
      isVerified: data.isVerified,
      slug: slugify(data.displayName),
    };
    await setDocument("users", uid, profile, token);
    console.log("  ✓ Created Firestore artist profile");
  }

  // Portfolio posts
  const postImages = [
    "https://images.unsplash.com/photo-1542891873-b247c3e64de3?w=600",
    "https://images.unsplash.com/photo-1590246814883-57c511e8f2ac?w=600",
    "https://images.unsplash.com/photo-1604076913837-52ab5629fde9?w=600",
    "https://images.unsplash.com/photo-1567177662154-dfeb4c93b6ae?w=600",
    "https://images.unsplash.com/photo-1572459031695-5484a01dc5d9?w=600",
  ];
  for (let i = 0; i < 5; i++) {
    await addDocument("portfolioPosts", {
      artistId: uid,
      mediaUrl: postImages[i % postImages.length],
      thumbnailUrl: postImages[i % postImages.length],
      mediaType: "image",
      caption: `${data.styles[i % data.styles.length]} piece — session ${i + 1}`,
      styles: [data.styles[i % data.styles.length]],
      bodyPart: ["forearm", "back", "shoulder", "calf", "chest"][i],
      sessionDurationHours: 3 + (i % 4),
      isPublic: true,
      likeCount: Math.floor(Math.random() * 200) + 10,
      createdAt: new Date(),
    }, token);
  }
  console.log("  ✓ Created 5 portfolio posts");

  // Availability slots — next 14 days
  const sessionTypes = ["full_day", "half_day", "flash", "consultation"];
  for (let day = 1; day <= 14; day += 2) {
    await addDocument("slots", {
      artistId: uid,
      tripId: null,
      startTime: hoursFromNow(day, 10),
      endTime: hoursFromNow(day, 18),
      durationMinutes: 480,
      status: "available",
      location: {
        city: data.baseCity,
        country: data.baseCountry,
        studioName: `${data.displayName.split(" ")[0]}'s Studio`,
        coordinates: null,
        address: null,
        isVirtual: false,
      },
      sessionType: sessionTypes[day % 4],
      depositRequired: day % 4 === 0 ? 50 : null,
      notes: "",
      googleCalendarEventId: null,
    }, token);
  }
  console.log("  ✓ Created 7 availability slots");

  return { uid, token };
}

async function seedClient(data: (typeof CLIENTS)[0]) {
  console.log(`\nSeeding client: ${data.displayName}`);
  const { uid, token } = await createOrSignIn(data.email, data.password, data.displayName);

  if (await docExists("users", uid, token)) {
    console.log("  → Firestore doc already exists, skipping profile");
    return { uid, token };
  }

  await setDocument("users", uid, {
    id: uid,
    email: data.email,
    displayName: data.displayName,
    avatarUrl: null,
    role: "client",
    createdAt: new Date(),
    updatedAt: new Date(),
    fcmTokens: [] as string[],
    timezone: "UTC",
    phone: data.phone,
    preferredStyles: data.preferredStyles,
    gamification: { loyaltyPoints: 120, level: 2, badges: [] as any[], visitCount: 3, referralCount: 1 },
    connectedArtistIds: [] as string[],
  }, token);
  console.log("  ✓ Created Firestore client profile");
  return { uid, token };
}

async function seedAppointments(
  artistUid: string, artistToken: string,
  clientUid: string, clientName: string
) {
  await addDocument("appointments", {
    slotId: "",
    artistId: artistUid,
    clientId: clientUid,
    clientName,
    clientAvatarUrl: null,
    status: "completed",
    tattooDescription: "Geometric wolf on left forearm, blackwork, roughly 15cm",
    tattooStyle: "geometric",
    referenceImageUrls: [] as string[],
    bodyPlacement: "Left forearm",
    estimatedSizeInches: 6,
    budget: 400,
    preferredChannel: "in_app",
    clientNotes: "No allergies, prefer morning appointments",
    artistNotes: "Great client, very clear design vision",
    depositPaid: true,
    depositAmount: 80,
    confirmedAt: daysFromNow(-14),
    completedAt: daysFromNow(-7),
    createdAt: daysFromNow(-21),
    updatedAt: daysFromNow(-7),
  }, artistToken);

  await addDocument("appointments", {
    slotId: "",
    artistId: artistUid,
    clientId: clientUid,
    clientName,
    clientAvatarUrl: null,
    status: "requested",
    tattooDescription: "Minimalist butterfly on right wrist, single needle style",
    tattooStyle: "minimalist",
    referenceImageUrls: [] as string[],
    bodyPlacement: "Right wrist",
    estimatedSizeInches: 3,
    budget: 150,
    preferredChannel: "in_app",
    clientNotes: "",
    artistNotes: "",
    depositPaid: false,
    depositAmount: null,
    confirmedAt: null,
    completedAt: null,
    createdAt: daysFromNow(-2),
    updatedAt: daysFromNow(-2),
  }, artistToken);

  console.log("  ✓ Created 2 appointments (1 completed, 1 requested)");
}

async function seedReview(artistUid: string, clientUid: string, clientName: string, token: string) {
  await addDocument("reviews", {
    artistId: artistUid,
    clientId: clientUid,
    clientName,
    clientAvatarUrl: null,
    appointmentId: "seed-appointment",
    rating: 5,
    comment: "Mario is incredibly talented. The geometric wolf exceeded every expectation. Clean lines, precise shading. Highly recommend!",
    tattooStyle: "geometric",
    bodyPlacement: "Left forearm",
    isPublic: true,
    createdAt: new Date(),
  }, token);
  console.log("  ✓ Created 1 review");
}

async function seedConversation(
  artistUid: string, artistName: string, artistToken: string,
  clientUid: string, clientName: string
) {
  const convoId = await addDocument("conversations", {
    artistId: artistUid,
    clientId: clientUid,
    artistName,
    clientName,
    artistAvatarUrl: null,
    clientAvatarUrl: null,
    channel: "in_app",
    lastMessage: "Looking forward to the session!",
    lastMessageAt: new Date(),
    unreadCountArtist: 1,
    unreadCountClient: 0,
    externalThreadId: null,
    isArchived: false,
  }, artistToken);

  const messages = [
    { senderId: clientUid, senderRole: "client", content: "Hi! I love your blackwork geometric pieces. Would you be available for a wolf design?" },
    { senderId: artistUid, senderRole: "artist", content: "Hey! Yes absolutely, geometric wolves are one of my favourites. What size are you thinking?" },
    { senderId: clientUid, senderRole: "client", content: "Maybe 15cm on my forearm? I've attached some reference images." },
    { senderId: artistUid, senderRole: "artist", content: "Perfect size for a forearm. I'll look at the references and send a design concept." },
    { senderId: clientUid, senderRole: "client", content: "Looking forward to the session!" },
  ];

  for (const msg of messages) {
    await addDocument(`conversations/${convoId}/messages`, {
      ...msg,
      conversationId: convoId,
      mediaUrls: [] as string[],
      channel: "in_app",
      externalMessageId: null,
      isRead: true,
      sentAt: new Date(),
      deliveredAt: null,
    }, artistToken);
  }
  console.log("  ✓ Created conversation + 5 messages");
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🌱 InkFlow Database Seeder\n");
  console.log("Project:", PROJECT);

  if (!API_KEY || !PROJECT) {
    throw new Error("Missing EXPO_PUBLIC_FIREBASE_API_KEY or EXPO_PUBLIC_FIREBASE_PROJECT_ID in .env.local");
  }

  const artistResults: Array<{ uid: string; token: string; name: string }> = [];
  for (const artist of ARTISTS) {
    const { uid, token } = await seedArtist(artist);
    artistResults.push({ uid, token, name: artist.displayName });
  }

  const clientResults: Array<{ uid: string; token: string; name: string }> = [];
  for (const client of CLIENTS) {
    const { uid, token } = await seedClient(client);
    clientResults.push({ uid, token, name: client.displayName });
  }

  // Cross-seed relationships
  console.log("\nSeeding cross-user data...");
  // Alex ↔ Mario
  await seedAppointments(artistResults[0].uid, artistResults[0].token, clientResults[0].uid, clientResults[0].name);
  await seedReview(artistResults[0].uid, clientResults[0].uid, clientResults[0].name, clientResults[0].token);
  await seedConversation(artistResults[0].uid, artistResults[0].name, artistResults[0].token, clientResults[0].uid, clientResults[0].name);
  // Jamie ↔ Yuki
  await seedAppointments(artistResults[1].uid, artistResults[1].token, clientResults[1].uid, clientResults[1].name);
  await seedConversation(artistResults[1].uid, artistResults[1].name, artistResults[1].token, clientResults[1].uid, clientResults[1].name);

  console.log("\n✅ Seed complete!\n");
  console.log("Login credentials:");
  console.log("  Artists:");
  ARTISTS.forEach(a => console.log(`    ${a.email}  /  ${a.password}`));
  console.log("  Clients:");
  CLIENTS.forEach(c => console.log(`    ${c.email}  /  ${c.password}`));

  process.exit(0);
}

main().catch(err => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
