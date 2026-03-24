/**
 * GAMIFICATION SERVICE TESTS
 *
 * Covers awardXP, awardClientLoyalty, and updateBookingStreak
 * with a mocked Firestore SDK.
 */

// ─── Firestore mocks ──────────────────────────────────────────────────────────

const mockGetDoc  = jest.fn();
const mockUpdateDoc = jest.fn();
const mockGetDocs  = jest.fn();
const mockDoc      = jest.fn((_db: any, col: string, id: string) => ({ _col: col, _id: id }));
const mockCollection = jest.fn((_db: any, col: string) => ({ _col: col }));
const mockQuery    = jest.fn((...args: any[]) => ({ _query: args }));
const mockWhere    = jest.fn((...args: any[]) => ({ _where: args }));

jest.mock("firebase/firestore", () => ({
  doc:        (db: any, col: any, id?: any) => mockDoc(db, col, id),
  collection: (db: any, col: any) => mockCollection(db, col),
  getDoc:     (ref: any) => mockGetDoc(ref),
  getDocs:    (q: any) => mockGetDocs(q),
  updateDoc:  (ref: any, data: any) => mockUpdateDoc(ref, data),
  query:      (...args: any[]) => mockQuery(...args),
  where:      (...args: any[]) => mockWhere(...args),
  orderBy:    jest.fn((...args: any[]) => ({ _orderBy: args })),
  limit:      jest.fn((n: number) => ({ _limit: n })),
}));

jest.mock("../../src/services/firebase/config", () => ({ db: {} }));

import { awardXP, awardClientLoyalty, updateBookingStreak } from "../../src/services/gamification";
import { BadgeSlug, UserRole } from "../../src/types/models";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeArtistSnap(overrides: Record<string, any> = {}) {
  const base = {
    id: "artist-1",
    role: "artist",
    displayName: "Alex Reyes",
    email: "artist@test.com",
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
      completedAppointments: 0,
      totalAppointments: 0,
      cancelledAppointments: 0,
      averageRating: null,
      reviewCount: 0,
      repeatClientPercentage: 0,
      totalEarnings: 0,
      profileViewCount: 0,
    },
    integrations: {
      whatsapp:       { connected: false },
      instagram:      { connected: false },
      tiktok:         { connected: false },
      googleCalendar: { connected: false },
      googleChat:     { connected: false },
      email:          { connected: false },
    },
    styles: [],
    portfolioImageUrls: [],
    ...overrides,
  };
  return { exists: () => true, data: () => base };
}

function makeClientSnap(overrides: Record<string, any> = {}) {
  const base = {
    id: "client-1",
    role: "client",
    displayName: "Jamie Lee",
    email: "client@test.com",
    gamification: {
      loyaltyPoints: 0,
      level: 1,
      badges: [],
      visitCount: 0,
      referralCount: 0,
    },
    connectedArtistIds: [],
    ...overrides,
  };
  return { exists: () => true, data: () => base };
}

// ─── awardXP ──────────────────────────────────────────────────────────────────

describe("awardXP", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // getDocs used for travel/portfolio stat fetches — return empty by default
    mockGetDocs.mockResolvedValue({ docs: [] });
    mockUpdateDoc.mockResolvedValue(undefined);
  });

  it("adds XP and writes updated gamification to Firestore", async () => {
    mockGetDoc.mockResolvedValue(makeArtistSnap());

    const result = await awardXP("artist-1", "COMPLETE_APPOINTMENT");

    expect(result.xpAwarded).toBeGreaterThan(0);
    expect(result.newTotalXP).toBe(result.xpAwarded);
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["gamification.totalXP"]).toBe(result.xpAwarded);
  });

  it("does not level up when XP is below threshold", async () => {
    mockGetDoc.mockResolvedValue(makeArtistSnap());

    const result = await awardXP("artist-1", "COMPLETE_APPOINTMENT");

    // Level 1 threshold is 500 XP — COMPLETE_APPOINTMENT is well below that
    expect(result.leveledUp).toBe(false);
    expect(result.newLevel).toBe(1);
  });

  it("levels up when totalXP crosses level threshold", async () => {
    // Give artist 490 XP — one COMPLETE_APPOINTMENT (100 XP) will push past 500
    mockGetDoc.mockResolvedValue(
      makeArtistSnap({
        gamification: {
          level: 1,
          currentXP: 490,
          totalXP: 490,
          xpToNextLevel: 10,
          badges: [],
          streaks: { postingStreak: 0, longestPostingStreak: 0, bookingStreak: 0, lastPostDate: null, lastBookingDate: null },
          leaderboardRank: null,
        },
      })
    );

    const result = await awardXP("artist-1", "COMPLETE_APPOINTMENT");

    expect(result.leveledUp).toBe(true);
    expect(result.newLevel).toBeGreaterThan(1);
  });

  it("unlocks FIRST_BOOKING badge on first completed appointment", async () => {
    mockGetDoc.mockResolvedValue(makeArtistSnap());

    const result = await awardXP("artist-1", "COMPLETE_APPOINTMENT");

    const slugs = result.newBadges.map((b) => b.slug);
    expect(slugs).toContain(BadgeSlug.FIRST_BOOKING);
  });

  it("does not re-unlock an already-earned badge", async () => {
    const existingBadge = {
      id: BadgeSlug.FIRST_BOOKING,
      slug: BadgeSlug.FIRST_BOOKING,
      name: "First Booking",
      description: "",
      iconUrl: "🎨",
      rarity: "common",
      earnedAt: new Date(),
    };
    mockGetDoc.mockResolvedValue(
      makeArtistSnap({
        gamification: {
          level: 1,
          currentXP: 0,
          totalXP: 0,
          xpToNextLevel: 500,
          badges: [existingBadge],
          streaks: { postingStreak: 0, longestPostingStreak: 0, bookingStreak: 0, lastPostDate: null, lastBookingDate: null },
          leaderboardRank: null,
        },
        stats: {
          completedAppointments: 1,
          totalAppointments: 1,
          cancelledAppointments: 0,
          averageRating: null,
          reviewCount: 0,
          repeatClientPercentage: 0,
          totalEarnings: 0,
          profileViewCount: 0,
        },
      })
    );

    const result = await awardXP("artist-1", "COMPLETE_APPOINTMENT");

    const slugs = result.newBadges.map((b) => b.slug);
    expect(slugs).not.toContain(BadgeSlug.FIRST_BOOKING);
  });

  it("increments stats.completedAppointments when event is COMPLETE_APPOINTMENT", async () => {
    mockGetDoc.mockResolvedValue(makeArtistSnap());

    await awardXP("artist-1", "COMPLETE_APPOINTMENT");

    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["stats.completedAppointments"]).toBe(1);
    expect(written["stats.totalAppointments"]).toBe(1);
  });

  it("throws when artist document does not exist", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    await expect(awardXP("missing", "COMPLETE_APPOINTMENT")).rejects.toThrow("Artist not found");
  });
});

// ─── awardClientLoyalty ───────────────────────────────────────────────────────

describe("awardClientLoyalty", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateDoc.mockResolvedValue(undefined);
  });

  it("awards loyalty points and writes to Firestore", async () => {
    mockGetDoc.mockResolvedValue(makeClientSnap());

    const result = await awardClientLoyalty("client-1", "COMPLETE_SESSION");

    expect(result.pointsAwarded).toBe(100);
    expect(result.newTotal).toBe(100);
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["gamification.loyaltyPoints"]).toBe(100);
  });

  it("increments visitCount when event is COMPLETE_SESSION", async () => {
    mockGetDoc.mockResolvedValue(makeClientSnap());

    await awardClientLoyalty("client-1", "COMPLETE_SESSION");

    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["gamification.visitCount"]).toBe(1);
  });

  it("does not increment visitCount for non-session events", async () => {
    mockGetDoc.mockResolvedValue(makeClientSnap());

    await awardClientLoyalty("client-1", "LEAVE_REVIEW");

    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["gamification.visitCount"]).toBeUndefined();
  });

  it("detects client level-up when points cross threshold", async () => {
    // Level 2 threshold is 500 pts — give client 490 pts
    mockGetDoc.mockResolvedValue(
      makeClientSnap({ gamification: { loyaltyPoints: 490, level: 1, badges: [], visitCount: 0, referralCount: 0 } })
    );

    const result = await awardClientLoyalty("client-1", "COMPLETE_SESSION"); // +100 → 590

    expect(result.leveledUp).toBe(true);
    expect(result.newLevel).toBeGreaterThan(1);
  });

  it("unlocks FIRST_TATTOO badge on first COMPLETE_SESSION", async () => {
    mockGetDoc.mockResolvedValue(makeClientSnap());

    const result = await awardClientLoyalty("client-1", "COMPLETE_SESSION");

    const slugs = result.newBadges.map((b) => b.slug);
    expect(slugs).toContain(BadgeSlug.FIRST_TATTOO);
  });

  it("throws when client document does not exist", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    await expect(awardClientLoyalty("missing", "COMPLETE_SESSION")).rejects.toThrow("Client not found");
  });
});

// ─── updateBookingStreak ──────────────────────────────────────────────────────

describe("updateBookingStreak", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateDoc.mockResolvedValue(undefined);
  });

  it("starts streak at 1 when no previous booking", async () => {
    mockGetDoc.mockResolvedValue(makeArtistSnap());

    await updateBookingStreak("artist-1");

    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["gamification.streaks.bookingStreak"]).toBe(1);
  });

  it("increments streak when last booking was within one week", async () => {
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    mockGetDoc.mockResolvedValue(
      makeArtistSnap({
        gamification: {
          level: 1, currentXP: 0, totalXP: 0, xpToNextLevel: 500, badges: [],
          streaks: {
            postingStreak: 0, longestPostingStreak: 0,
            bookingStreak: 3,
            lastBookingDate: twoDaysAgo,
            lastPostDate: null,
          },
          leaderboardRank: null,
        },
      })
    );

    await updateBookingStreak("artist-1");

    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["gamification.streaks.bookingStreak"]).toBe(4);
  });

  it("resets streak to 1 when last booking was more than one week ago", async () => {
    const tenDaysAgo = new Date();
    tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);

    mockGetDoc.mockResolvedValue(
      makeArtistSnap({
        gamification: {
          level: 1, currentXP: 0, totalXP: 0, xpToNextLevel: 500, badges: [],
          streaks: {
            postingStreak: 0, longestPostingStreak: 0,
            bookingStreak: 5,
            lastBookingDate: tenDaysAgo,
            lastPostDate: null,
          },
          leaderboardRank: null,
        },
      })
    );

    await updateBookingStreak("artist-1");

    const written = mockUpdateDoc.mock.calls[0][1];
    expect(written["gamification.streaks.bookingStreak"]).toBe(1);
  });

  it("silently returns when artist document does not exist", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    await expect(updateBookingStreak("missing")).resolves.toBeUndefined();
    expect(mockUpdateDoc).not.toHaveBeenCalled();
  });
});
