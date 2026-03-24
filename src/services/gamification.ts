/**
 * GAMIFICATION SERVICE
 *
 * Handles XP, leveling, badge unlocks, and streaks for both artists and clients.
 *
 * Artist flow:
 *   awardXP(artistId, 'COMPLETE_APPOINTMENT')
 *     → reads current gamification state
 *     → computes new XP / level-up
 *     → checks for badge unlocks (including travel and style badges)
 *     → atomic Firestore write
 *     → returns { leveledUp, newBadges }
 *
 * Client flow:
 *   awardClientLoyalty(clientId, event)
 *     → awards loyalty points and checks client badge unlocks
 */

import {
  doc, updateDoc, getDoc, collection, query,
  where, getDocs,
} from "firebase/firestore";
import { db } from "@services/firebase/config";
import {
  ArtistGamification,
  ArtistProfile,
  Badge,
  BadgeSlug,
  BadgeRarity,
  ClientProfile,
  Trip,
} from "@/types/models";
import { XP_REWARDS, LEVEL_XP_THRESHOLDS } from "@utils/constants";

// ─── Badge Definitions ────────────────────────────────────────────────────────

const BADGE_DEFS: Record<BadgeSlug, Omit<Badge, "id" | "earnedAt">> = {
  [BadgeSlug.FIRST_BOOKING]: {
    slug: BadgeSlug.FIRST_BOOKING,
    name: "First Booking",
    description: "Completed your first tattoo session",
    iconUrl: "🎨",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.TEN_BOOKINGS]: {
    slug: BadgeSlug.TEN_BOOKINGS,
    name: "Booking Machine",
    description: "Completed 10 tattoo sessions",
    iconUrl: "🔥",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.HUNDRED_BOOKINGS]: {
    slug: BadgeSlug.HUNDRED_BOOKINGS,
    name: "Century",
    description: "Completed 100 tattoo sessions",
    iconUrl: "💎",
    rarity: "legendary" as BadgeRarity,
  },
  [BadgeSlug.STREAK_7_DAYS]: {
    slug: BadgeSlug.STREAK_7_DAYS,
    name: "Week Warrior",
    description: "Posted to your portfolio 7 days in a row",
    iconUrl: "⚡",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.STREAK_30_DAYS]: {
    slug: BadgeSlug.STREAK_30_DAYS,
    name: "Monthly Grind",
    description: "Posted to your portfolio 30 days in a row",
    iconUrl: "🌙",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.STREAK_90_DAYS]: {
    slug: BadgeSlug.STREAK_90_DAYS,
    name: "Unstoppable",
    description: "Posted to your portfolio 90 days in a row",
    iconUrl: "🚀",
    rarity: "epic" as BadgeRarity,
  },
  [BadgeSlug.STREAK_365_DAYS]: {
    slug: BadgeSlug.STREAK_365_DAYS,
    name: "Eternal Artist",
    description: "Posted to your portfolio every day for a year",
    iconUrl: "👑",
    rarity: "legendary" as BadgeRarity,
  },
  [BadgeSlug.FIRST_TRIP]: {
    slug: BadgeSlug.FIRST_TRIP,
    name: "Wanderer",
    description: "Scheduled your first travel guest spot",
    iconUrl: "✈️",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.NOMAD]: {
    slug: BadgeSlug.NOMAD,
    name: "Nomad",
    description: "Tattooed in 5 different cities",
    iconUrl: "🗺️",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.GLOBE_TROTTER]: {
    slug: BadgeSlug.GLOBE_TROTTER,
    name: "Globe Trotter",
    description: "Tattooed in 3 different countries",
    iconUrl: "🌍",
    rarity: "epic" as BadgeRarity,
  },
  [BadgeSlug.STYLE_SPECIALIST]: {
    slug: BadgeSlug.STYLE_SPECIALIST,
    name: "Style Specialist",
    description: "Posted 20 pieces in the same style",
    iconUrl: "🎯",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.MULTI_STYLE]: {
    slug: BadgeSlug.MULTI_STYLE,
    name: "Versatile",
    description: "Posted work across 5 or more styles",
    iconUrl: "🌈",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.INTEGRATOR]: {
    slug: BadgeSlug.INTEGRATOR,
    name: "Fully Connected",
    description: "Connected all platform integrations",
    iconUrl: "🔗",
    rarity: "epic" as BadgeRarity,
  },
  [BadgeSlug.SUPER_ARTIST]: {
    slug: BadgeSlug.SUPER_ARTIST,
    name: "Super Artist",
    description: "Ranked in the top 10% of artists",
    iconUrl: "⭐",
    rarity: "legendary" as BadgeRarity,
  },
  [BadgeSlug.FIRST_TATTOO]: {
    slug: BadgeSlug.FIRST_TATTOO,
    name: "First Ink",
    description: "Got your first tattoo through InkFlow",
    iconUrl: "🖋️",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.LOYAL_CLIENT]: {
    slug: BadgeSlug.LOYAL_CLIENT,
    name: "Loyal Client",
    description: "Booked 3 sessions with the same artist",
    iconUrl: "❤️",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.COLLECTOR]: {
    slug: BadgeSlug.COLLECTOR,
    name: "Collector",
    description: "Booked sessions with 3 different artists",
    iconUrl: "🏛️",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.AMBASSADOR]: {
    slug: BadgeSlug.AMBASSADOR,
    name: "Ambassador",
    description: "Referred 3 clients to InkFlow",
    iconUrl: "🤝",
    rarity: "epic" as BadgeRarity,
  },
};

// ─── XP Award Result ──────────────────────────────────────────────────────────

export interface XPAwardResult {
  xpAwarded: number;
  newTotalXP: number;
  newLevel: number;
  leveledUp: boolean;
  newBadges: Badge[];
}

export interface ClientLoyaltyResult {
  pointsAwarded: number;
  newTotal: number;
  newLevel: number;
  leveledUp: boolean;
  newBadges: Badge[];
}

// ─── Level Calculation ────────────────────────────────────────────────────────

export function getLevelForXP(totalXP: number): number {
  let level = 1;
  for (let i = 0; i < LEVEL_XP_THRESHOLDS.length; i++) {
    if (totalXP >= LEVEL_XP_THRESHOLDS[i]) {
      level = i + 1;
    } else {
      break;
    }
  }
  return level;
}

export function getXPToNextLevel(totalXP: number): number {
  const currentLevel = getLevelForXP(totalXP);
  const nextThreshold = LEVEL_XP_THRESHOLDS[currentLevel];
  if (!nextThreshold) return 0;
  return nextThreshold - totalXP;
}

// ─── Helpers: travel & portfolio data ────────────────────────────────────────

async function fetchTravelStats(artistId: string): Promise<{ cities: number; countries: number }> {
  const snap = await getDocs(
    query(collection(db, "trips"), where("artistId", "==", artistId))
  );
  const trips = snap.docs.map((d) => d.data() as Trip);
  const cities = new Set(trips.map((t) => `${t.destinationCity}|${t.destinationCountry}`)).size;
  const countries = new Set(trips.map((t) => t.destinationCountry)).size;
  return { cities, countries };
}

async function fetchPortfolioStyleStats(artistId: string): Promise<{ maxStyleCount: number; distinctStyles: number }> {
  const snap = await getDocs(
    query(collection(db, "portfolioPosts"), where("artistId", "==", artistId))
  );
  const styleCounts: Record<string, number> = {};
  for (const d of snap.docs) {
    const styles: string[] = d.data().styles ?? [];
    for (const s of styles) {
      styleCounts[s] = (styleCounts[s] ?? 0) + 1;
    }
  }
  const maxStyleCount = Math.max(0, ...Object.values(styleCounts));
  const distinctStyles = Object.keys(styleCounts).length;
  return { maxStyleCount, distinctStyles };
}

// ─── Badge Unlock Checks (Artist) ────────────────────────────────────────────

interface BadgeContext {
  travelStats?: { cities: number; countries: number };
  portfolioStats?: { maxStyleCount: number; distinctStyles: number };
}

function checkBadgeUnlocks(
  profile: ArtistProfile,
  event: keyof typeof XP_REWARDS,
  existingSlugs: Set<BadgeSlug>,
  ctx: BadgeContext = {}
): Badge[] {
  const newBadges: Badge[] = [];

  const maybeUnlock = (slug: BadgeSlug, condition: boolean) => {
    if (condition && !existingSlugs.has(slug)) {
      newBadges.push({ ...BADGE_DEFS[slug], id: slug, earnedAt: new Date() });
    }
  };

  const completed = profile.stats.completedAppointments;
  const streak = profile.gamification.streaks.postingStreak;

  // Booking milestones
  maybeUnlock(BadgeSlug.FIRST_BOOKING,   event === "COMPLETE_APPOINTMENT" && completed >= 1);
  maybeUnlock(BadgeSlug.TEN_BOOKINGS,    event === "COMPLETE_APPOINTMENT" && completed >= 10);
  maybeUnlock(BadgeSlug.HUNDRED_BOOKINGS,event === "COMPLETE_APPOINTMENT" && completed >= 100);

  // Posting streak badges
  maybeUnlock(BadgeSlug.STREAK_7_DAYS,   streak >= 7);
  maybeUnlock(BadgeSlug.STREAK_30_DAYS,  streak >= 30);
  maybeUnlock(BadgeSlug.STREAK_90_DAYS,  streak >= 90);
  maybeUnlock(BadgeSlug.STREAK_365_DAYS, streak >= 365);

  // Travel badges — require trip data
  maybeUnlock(BadgeSlug.FIRST_TRIP, event === "FIRST_TRIP");
  if (ctx.travelStats) {
    maybeUnlock(BadgeSlug.NOMAD,         ctx.travelStats.cities >= 5);
    maybeUnlock(BadgeSlug.GLOBE_TROTTER, ctx.travelStats.countries >= 3);
  }

  // Portfolio style badges — require portfolio data
  if (ctx.portfolioStats) {
    maybeUnlock(BadgeSlug.STYLE_SPECIALIST, ctx.portfolioStats.maxStyleCount >= 20);
    maybeUnlock(BadgeSlug.MULTI_STYLE,      ctx.portfolioStats.distinctStyles >= 5);
  }

  // All integrations connected
  const allConnected = Object.values(profile.integrations).every((i) => i.connected);
  maybeUnlock(BadgeSlug.INTEGRATOR, allConnected);

  return newBadges;
}

// ─── Main Artist Award Function ───────────────────────────────────────────────

export async function awardXP(
  artistId: string,
  event: keyof typeof XP_REWARDS
): Promise<XPAwardResult> {
  const xpAwarded = XP_REWARDS[event];

  const snap = await getDoc(doc(db, "users", artistId));
  if (!snap.exists()) throw new Error("Artist not found");
  const profile = snap.data() as ArtistProfile;

  const g = profile.gamification;
  const oldLevel = g.level;
  const newTotalXP = g.totalXP + xpAwarded;
  const newLevel = getLevelForXP(newTotalXP);
  const xpToNextLevel = getXPToNextLevel(newTotalXP);
  const leveledUp = newLevel > oldLevel;
  const levelStartXP = LEVEL_XP_THRESHOLDS[newLevel - 1] ?? 0;
  const newCurrentXP = newTotalXP - levelStartXP;

  // Fetch additional data needed for travel / portfolio badges
  const ctx: BadgeContext = {};
  if (event === "FIRST_TRIP") {
    ctx.travelStats = await fetchTravelStats(artistId);
  }
  if (event === "POST_PORTFOLIO") {
    ctx.portfolioStats = await fetchPortfolioStyleStats(artistId);
  }

  const existingSlugs = new Set(g.badges.map((b) => b.slug));
  const profileForCheck: ArtistProfile = {
    ...profile,
    stats: {
      ...profile.stats,
      completedAppointments:
        event === "COMPLETE_APPOINTMENT"
          ? profile.stats.completedAppointments + 1
          : profile.stats.completedAppointments,
    },
  };
  const newBadges = checkBadgeUnlocks(profileForCheck, event, existingSlugs, ctx);

  const updatedGamification: ArtistGamification = {
    ...g,
    currentXP: newCurrentXP,
    totalXP: newTotalXP,
    xpToNextLevel,
    level: newLevel,
    badges: [...g.badges, ...newBadges],
  };

  const updates: Record<string, any> = {
    "gamification.currentXP":     updatedGamification.currentXP,
    "gamification.totalXP":       updatedGamification.totalXP,
    "gamification.xpToNextLevel": updatedGamification.xpToNextLevel,
    "gamification.level":         updatedGamification.level,
    "gamification.badges":        updatedGamification.badges,
  };

  if (event === "COMPLETE_APPOINTMENT") {
    updates["stats.completedAppointments"] = profile.stats.completedAppointments + 1;
    updates["stats.totalAppointments"]     = profile.stats.totalAppointments + 1;
  }

  await updateDoc(doc(db, "users", artistId), updates);

  return { xpAwarded, newTotalXP, newLevel, leveledUp, newBadges };
}

// ─── Client Loyalty Award ─────────────────────────────────────────────────────

/** Loyalty point values for client actions */
const CLIENT_POINT_REWARDS: Record<string, number> = {
  COMPLETE_SESSION:    100,
  REPEAT_VISIT:         50,
  LEAVE_REVIEW:         25,
  COMPLETE_PROFILE:     50,
  REFER_FRIEND:        150,
};

/** Client level thresholds (points required to reach each level) */
const CLIENT_LEVEL_THRESHOLDS = [0, 500, 1_500, 3_500, 7_000, 15_000];

function getClientLevel(totalPoints: number): number {
  let level = 1;
  for (let i = 0; i < CLIENT_LEVEL_THRESHOLDS.length; i++) {
    if (totalPoints >= CLIENT_LEVEL_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  return level;
}

function checkClientBadges(
  profile: ClientProfile,
  event: string,
  existingSlugs: Set<BadgeSlug>,
  artistId?: string
): Badge[] {
  const newBadges: Badge[] = [];
  const maybeUnlock = (slug: BadgeSlug, condition: boolean) => {
    if (condition && !existingSlugs.has(slug)) {
      newBadges.push({ ...BADGE_DEFS[slug], id: slug, earnedAt: new Date() });
    }
  };

  const visits = profile.gamification.visitCount + (event === "COMPLETE_SESSION" ? 1 : 0);
  maybeUnlock(BadgeSlug.FIRST_TATTOO, visits >= 1);
  maybeUnlock(BadgeSlug.COLLECTOR,    visits >= 3);

  // LOYAL_CLIENT: booked 3+ sessions with the same artist
  // connectedArtistIds tracks which artists have created a CRM record for this client
  // A CRM record is created when the artist confirms — so count >= 3 with same artist
  // We approximate via connectedArtistIds length check (simplest client-side heuristic)
  // A full check would query appointments, but that's a Cloud Function concern
  if (artistId) {
    const sameArtistCount = profile.connectedArtistIds.filter((id) => id === artistId).length;
    maybeUnlock(BadgeSlug.LOYAL_CLIENT, sameArtistCount >= 2); // +1 for current
  }

  const referrals = profile.gamification.referralCount;
  maybeUnlock(BadgeSlug.AMBASSADOR, referrals >= 3);

  return newBadges;
}

export async function awardClientLoyalty(
  clientId: string,
  event: keyof typeof CLIENT_POINT_REWARDS,
  artistId?: string
): Promise<ClientLoyaltyResult> {
  const pointsAwarded = CLIENT_POINT_REWARDS[event] ?? 0;

  const snap = await getDoc(doc(db, "clientProfiles", clientId));
  if (!snap.exists()) throw new Error("Client not found");
  const profile = snap.data() as ClientProfile;

  const g = profile.gamification;
  const oldLevel = g.level;
  const newTotal = g.loyaltyPoints + pointsAwarded;
  const newLevel = getClientLevel(newTotal);
  const leveledUp = newLevel > oldLevel;

  const existingSlugs = new Set(g.badges.map((b) => b.slug));
  const newBadges = checkClientBadges(profile, event, existingSlugs, artistId);

  const updates: Record<string, any> = {
    "gamification.loyaltyPoints": newTotal,
    "gamification.level":         newLevel,
    "gamification.badges":        [...g.badges, ...newBadges],
  };

  if (event === "COMPLETE_SESSION") {
    updates["gamification.visitCount"] = g.visitCount + 1;
  }

  await updateDoc(doc(db, "clientProfiles", clientId), updates);

  return { pointsAwarded, newTotal, newLevel, leveledUp, newBadges };
}

// ─── Streaks ──────────────────────────────────────────────────────────────────

export async function updatePostingStreak(artistId: string): Promise<void> {
  const snap = await getDoc(doc(db, "users", artistId));
  if (!snap.exists()) return;

  const profile = snap.data() as ArtistProfile;
  const streaks = profile.gamification.streaks;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lastPost = streaks.lastPostDate ? new Date(streaks.lastPostDate) : null;
  if (lastPost) lastPost.setHours(0, 0, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  let newStreak: number;
  if (!lastPost) {
    newStreak = 1;
  } else if (lastPost.getTime() === yesterday.getTime()) {
    newStreak = streaks.postingStreak + 1;
  } else if (lastPost.getTime() === today.getTime()) {
    newStreak = streaks.postingStreak; // already posted today
  } else {
    newStreak = 1; // missed days — reset
  }

  const longestStreak = Math.max(newStreak, streaks.longestPostingStreak);

  await updateDoc(doc(db, "users", artistId), {
    "gamification.streaks.postingStreak":        newStreak,
    "gamification.streaks.longestPostingStreak": longestStreak,
    "gamification.streaks.lastPostDate":         today,
  });

  // Award XP at streak milestones
  if (newStreak === 7)   await awardXP(artistId, "STREAK_7_DAYS");
  else if (newStreak === 30)  await awardXP(artistId, "STREAK_30_DAYS");
  else if (newStreak === 90)  await awardXP(artistId, "STREAK_90_DAYS");
}

export async function updateBookingStreak(artistId: string): Promise<void> {
  const snap = await getDoc(doc(db, "users", artistId));
  if (!snap.exists()) return;

  const profile = snap.data() as ArtistProfile;
  const streaks = profile.gamification.streaks;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lastBooking = streaks.lastBookingDate ? new Date(streaks.lastBookingDate) : null;
  if (lastBooking) lastBooking.setHours(0, 0, 0, 0);

  // Booking streak counts bookings per week (not per day)
  const oneWeekAgo = new Date(today);
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  const newStreak = lastBooking && lastBooking >= oneWeekAgo
    ? streaks.bookingStreak + 1
    : 1;

  await updateDoc(doc(db, "users", artistId), {
    "gamification.streaks.bookingStreak":    newStreak,
    "gamification.streaks.lastBookingDate":  today,
  });
}
