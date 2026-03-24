/**
 * Seed script — adds test artists to Firestore using the client SDK.
 * Run with: node scripts/seed-artists.mjs
 *
 * Uses the same Firebase project as the app (inkflow-55568).
 * Creates 3 test artists directly via the REST API (no auth required for admin write).
 */

import { initializeApp } from "firebase/app";
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCSuw6wO4aKPQya_vcquaGRKLUNEmjOKec",
  authDomain: "inkflow-55568.firebaseapp.com",
  projectId: "inkflow-55568",
  storageBucket: "inkflow-55568.firebasestorage.app",
  messagingSenderId: "723265387955",
  appId: "1:723265387955:web:561ea76345e4ac3454dfc6",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const now = Timestamp.now();

const defaultIntegrations = {
  whatsapp: { connected: false, phoneNumber: null, accessToken: null },
  instagram: { connected: false, userId: null, accessToken: null, pageId: null },
  tiktok: { connected: false, userId: null, accessToken: null },
  googleCalendar: { connected: false, calendarId: null, refreshToken: null },
  googleChat: { connected: false, spaceId: null, webhookUrl: null },
  email: { connected: false, address: null, smtpConfigured: false },
};

const defaultGamification = {
  level: 1,
  currentXP: 0,
  totalXP: 0,
  xpToNextLevel: 100,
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

const defaultStats = {
  totalAppointments: 0,
  completedAppointments: 0,
  cancelledAppointments: 0,
  averageRating: null,
  reviewCount: 0,
  repeatClientPercentage: 0,
  totalEarnings: 0,
  profileViewCount: 0,
};

const testArtists = [
  {
    email: "test.artist@inkflow.test",
    password: "TestPass123!",
    profile: {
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
      gamification: defaultGamification,
      stats: defaultStats,
      isVerified: true,
      slug: "alex_reyes_tattoo",
      fcmTokens: [],
      timezone: "America/New_York",
    },
  },
  {
    email: "artist2@inkflow.test",
    password: "TestPass123!",
    profile: {
      displayName: "Sofia Mendes",
      avatarUrl: null,
      role: "artist",
      bio: "Watercolor and realism artist from São Paulo. Bringing vibrant color work to life.",
      styles: ["watercolor", "realism", "neo_traditional"],
      priceRangeMin: 200,
      priceRangeMax: 800,
      currency: "BRL",
      instagramHandle: "sofia.ink",
      tiktokHandle: "sofiaink",
      websiteUrl: null,
      baseCity: "São Paulo",
      baseCountry: "BR",
      baseCoordinates: { latitude: -23.5505, longitude: -46.6333 },
      isAcceptingRequests: true,
      portfolioImageUrls: [],
      coverImageUrl: null,
      googleCalendarId: null,
      integrations: defaultIntegrations,
      gamification: defaultGamification,
      stats: defaultStats,
      isVerified: true,
      slug: "sofia_mendes_tattoo",
      fcmTokens: [],
      timezone: "America/Sao_Paulo",
    },
  },
  {
    email: "artist3@inkflow.test",
    password: "TestPass123!",
    profile: {
      displayName: "Kenji Yamamoto",
      avatarUrl: null,
      role: "artist",
      bio: "Traditional Japanese and tribal tattoo artist based in Tokyo. Master of bold lines and heritage designs.",
      styles: ["japanese", "tribal", "traditional"],
      priceRangeMin: 300,
      priceRangeMax: 1200,
      currency: "JPY",
      instagramHandle: "kenji.tattoo.tokyo",
      tiktokHandle: null,
      websiteUrl: null,
      baseCity: "Tokyo",
      baseCountry: "JP",
      baseCoordinates: { latitude: 35.6762, longitude: 139.6503 },
      isAcceptingRequests: true,
      portfolioImageUrls: [],
      coverImageUrl: null,
      googleCalendarId: null,
      integrations: defaultIntegrations,
      gamification: defaultGamification,
      stats: defaultStats,
      isVerified: true,
      slug: "kenji_yamamoto_tattoo",
      fcmTokens: [],
      timezone: "Asia/Tokyo",
    },
  },
];

async function seedArtist({ email, password, profile }) {
  let uid;

  // Try to sign in first, create if not exists
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    uid = cred.user.uid;
    console.log(`✓ Signed in existing user: ${email} (${uid})`);
  } catch {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      uid = cred.user.uid;
      console.log(`✓ Created new user: ${email} (${uid})`);
    } catch (err) {
      console.error(`✗ Failed to create/sign in ${email}:`, err.message);
      return;
    }
  }

  // Write artist profile to Firestore
  const artistDoc = {
    id: uid,
    email,
    ...profile,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, "users", uid), artistDoc, { merge: true });
  console.log(`✓ Artist profile written for ${profile.displayName}`);
}

async function main() {
  console.log("Seeding test artists to Firebase...\n");
  for (const artist of testArtists) {
    await seedArtist(artist);
  }
  console.log("\nDone! Artists added to Firestore.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
