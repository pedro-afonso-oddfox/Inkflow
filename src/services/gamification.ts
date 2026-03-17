/**
 * GAMIFICATION SERVICE
 *
 * 📚 LESSON: Gamification keeps artists engaged with the platform.
 * Every meaningful action earns XP, XP fills a progress bar, and at
 * certain thresholds the artist levels up and can unlock badges.
 *
 * The core concept here is an ATOMIC UPDATE — when awarding XP we must
 * update currentXP, totalXP, xpToNextLevel, and possibly level all in one
 * Firestore write. If we split these into separate writes and the app
 * crashes between them, the data becomes inconsistent.
 *
 * Firestore's `updateDoc` writes all fields in a single operation,
 * which gives us the atomicity we need.
 *
 * Badge unlock logic runs client-side here for simplicity. In production
 * you'd move this to a Cloud Function triggered by the Firestore write,
 * so the artist can't cheat by modifying the client code.
 *
 * Flow:
 *   awardXP(artistId, 'COMPLETE_APPOINTMENT')
 *     → reads current gamification state from the profile
 *     → computes new XP, checks for level-up, checks for badge unlocks
 *     → writes everything back in one updateDoc call
 *     → returns { leveledUp, newBadges } so the UI can show celebrations
 */

import { doc, updateDoc, getDoc } from "firebase/firestore";
import { db } from "@services/firebase/config";
import {
  ArtistGamification,
  ArtistProfile,
  Badge,
  BadgeSlug,
  BadgeRarity,
} from "@/types/models";
import {
  XP_REWARDS,
  LEVEL_XP_THRESHOLDS,
} from "@utils/constants";

// ─── Badge Definitions ────────────────────────────────────────────────────────

const BADGE_DEFS: Record<BadgeSlug, Omit<Badge, "id" | "earnedAt">> = {
  [BadgeSlug.FIRST_BOOKING]: {
    slug: BadgeSlug.FIRST_BOOKING,
    name: "First Booking",
    description: "Completed your first tattoo session",
    iconUrl: "",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.TEN_BOOKINGS]: {
    slug: BadgeSlug.TEN_BOOKINGS,
    name: "Booking Machine",
    description: "Completed 10 tattoo sessions",
    iconUrl: "",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.HUNDRED_BOOKINGS]: {
    slug: BadgeSlug.HUNDRED_BOOKINGS,
    name: "Century",
    description: "Completed 100 tattoo sessions",
    iconUrl: "",
    rarity: "legendary" as BadgeRarity,
  },
  [BadgeSlug.STREAK_7_DAYS]: {
    slug: BadgeSlug.STREAK_7_DAYS,
    name: "Week Warrior",
    description: "Posted to your portfolio 7 days in a row",
    iconUrl: "",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.STREAK_30_DAYS]: {
    slug: BadgeSlug.STREAK_30_DAYS,
    name: "Monthly Grind",
    description: "Posted to your portfolio 30 days in a row",
    iconUrl: "",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.STREAK_90_DAYS]: {
    slug: BadgeSlug.STREAK_90_DAYS,
    name: "Unstoppable",
    description: "Posted to your portfolio 90 days in a row",
    iconUrl: "",
    rarity: "epic" as BadgeRarity,
  },
  [BadgeSlug.STREAK_365_DAYS]: {
    slug: BadgeSlug.STREAK_365_DAYS,
    name: "Eternal Artist",
    description: "Posted to your portfolio every day for a year",
    iconUrl: "",
    rarity: "legendary" as BadgeRarity,
  },
  [BadgeSlug.FIRST_TRIP]: {
    slug: BadgeSlug.FIRST_TRIP,
    name: "Wanderer",
    description: "Scheduled your first travel guest spot",
    iconUrl: "",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.NOMAD]: {
    slug: BadgeSlug.NOMAD,
    name: "Nomad",
    description: "Tattooed in 5 different cities",
    iconUrl: "",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.GLOBE_TROTTER]: {
    slug: BadgeSlug.GLOBE_TROTTER,
    name: "Globe Trotter",
    description: "Tattooed in 3 different countries",
    iconUrl: "",
    rarity: "epic" as BadgeRarity,
  },
  [BadgeSlug.STYLE_SPECIALIST]: {
    slug: BadgeSlug.STYLE_SPECIALIST,
    name: "Style Specialist",
    description: "Posted 20 pieces in the same style",
    iconUrl: "",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.MULTI_STYLE]: {
    slug: BadgeSlug.MULTI_STYLE,
    name: "Versatile",
    description: "Posted work across 5 or more styles",
    iconUrl: "",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.INTEGRATOR]: {
    slug: BadgeSlug.INTEGRATOR,
    name: "Fully Connected",
    description: "Connected all platform integrations",
    iconUrl: "",
    rarity: "epic" as BadgeRarity,
  },
  [BadgeSlug.SUPER_ARTIST]: {
    slug: BadgeSlug.SUPER_ARTIST,
    name: "Super Artist",
    description: "Ranked in the top 10% of artists",
    iconUrl: "",
    rarity: "legendary" as BadgeRarity,
  },
  [BadgeSlug.FIRST_TATTOO]: {
    slug: BadgeSlug.FIRST_TATTOO,
    name: "First Ink",
    description: "Got your first tattoo through InkFlow",
    iconUrl: "",
    rarity: "common" as BadgeRarity,
  },
  [BadgeSlug.LOYAL_CLIENT]: {
    slug: BadgeSlug.LOYAL_CLIENT,
    name: "Loyal Client",
    description: "Booked 3 sessions with the same artist",
    iconUrl: "",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.COLLECTOR]: {
    slug: BadgeSlug.COLLECTOR,
    name: "Collector",
    description: "Booked sessions with 3 different artists",
    iconUrl: "",
    rarity: "rare" as BadgeRarity,
  },
  [BadgeSlug.AMBASSADOR]: {
    slug: BadgeSlug.AMBASSADOR,
    name: "Ambassador",
    description: "Referred 3 clients to InkFlow",
    iconUrl: "",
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

// ─── Level Calculation ────────────────────────────────────────────────────────

/**
 * Given total XP, return the current level (1-based).
 * Scans LEVEL_XP_THRESHOLDS until the XP falls below the next threshold.
 */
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

/**
 * Returns how much XP is needed to reach the next level.
 */
export function getXPToNextLevel(totalXP: number): number {
  const currentLevel = getLevelForXP(totalXP);
  const nextThreshold = LEVEL_XP_THRESHOLDS[currentLevel]; // index = level (0-based)
  if (!nextThreshold) return 0; // Max level
  return nextThreshold - totalXP;
}

// ─── Badge Unlock Checks ──────────────────────────────────────────────────────

/**
 * Given the artist's current profile + what event just happened,
 * return any newly unlocked badges.
 *
 * Each check is pure: it reads from the profile state after the XP event
 * and returns a Badge if it should be unlocked.
 */
function checkBadgeUnlocks(
  profile: ArtistProfile,
  event: keyof typeof XP_REWARDS,
  existingSlugs: Set<BadgeSlug>
): Badge[] {
  const newBadges: Badge[] = [];

  const maybeUnlock = (slug: BadgeSlug, condition: boolean) => {
    if (condition && !existingSlugs.has(slug)) {
      newBadges.push({
        ...BADGE_DEFS[slug],
        id: slug,
        earnedAt: new Date(),
      });
    }
  };

  const completed = profile.stats.completedAppointments;
  const streak = profile.gamification.streaks.postingStreak;
  const trips = 0; // Would need trip count — simplified here

  // Booking milestones
  maybeUnlock(BadgeSlug.FIRST_BOOKING, event === "COMPLETE_APPOINTMENT" && completed >= 1);
  maybeUnlock(BadgeSlug.TEN_BOOKINGS, event === "COMPLETE_APPOINTMENT" && completed >= 10);
  maybeUnlock(BadgeSlug.HUNDRED_BOOKINGS, event === "COMPLETE_APPOINTMENT" && completed >= 100);

  // Streak badges
  maybeUnlock(BadgeSlug.STREAK_7_DAYS, streak >= 7);
  maybeUnlock(BadgeSlug.STREAK_30_DAYS, streak >= 30);
  maybeUnlock(BadgeSlug.STREAK_90_DAYS, streak >= 90);
  maybeUnlock(BadgeSlug.STREAK_365_DAYS, streak >= 365);

  // Trip badges
  maybeUnlock(BadgeSlug.FIRST_TRIP, event === "FIRST_TRIP");

  // Integration badge — all 6 connected
  const allConnected = Object.values(profile.integrations).every((i) => i.connected);
  maybeUnlock(BadgeSlug.INTEGRATOR, allConnected);

  return newBadges;
}

// ─── Main Award Function ──────────────────────────────────────────────────────

/**
 * Award XP to an artist for a given event.
 *
 * Steps:
 * 1. Fetch the current artist profile
 * 2. Compute new XP values and check for level-up
 * 3. Check for new badge unlocks
 * 4. Write everything in a single Firestore update
 * 5. Return what changed so the UI can celebrate
 */
export async function awardXP(
  artistId: string,
  event: keyof typeof XP_REWARDS
): Promise<XPAwardResult> {
  const xpAwarded = XP_REWARDS[event];

  // Read current state
  const snap = await getDoc(doc(db, "users", artistId));
  if (!snap.exists()) throw new Error("Artist not found");
  const profile = snap.data() as ArtistProfile;

  const g = profile.gamification;
  const oldLevel = g.level;
  const newTotalXP = g.totalXP + xpAwarded;
  const newLevel = getLevelForXP(newTotalXP);
  const xpToNextLevel = getXPToNextLevel(newTotalXP);
  const leveledUp = newLevel > oldLevel;

  // Compute new current XP (resets at each level threshold)
  const levelStartXP = LEVEL_XP_THRESHOLDS[newLevel - 1] ?? 0;
  const newCurrentXP = newTotalXP - levelStartXP;

  // Check for badge unlocks
  const existingSlugs = new Set(g.badges.map((b) => b.slug));
  // Temporarily update completedAppointments for badge checks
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
  const newBadges = checkBadgeUnlocks(profileForCheck, event, existingSlugs);

  // Build the updated gamification object
  const updatedGamification: ArtistGamification = {
    ...g,
    currentXP: newCurrentXP,
    totalXP: newTotalXP,
    xpToNextLevel,
    level: newLevel,
    badges: [...g.badges, ...newBadges],
  };

  // Single atomic Firestore write
  const updates: Record<string, any> = {
    "gamification.currentXP": updatedGamification.currentXP,
    "gamification.totalXP": updatedGamification.totalXP,
    "gamification.xpToNextLevel": updatedGamification.xpToNextLevel,
    "gamification.level": updatedGamification.level,
    "gamification.badges": updatedGamification.badges,
  };

  // If a completed appointment, also bump the stats counter
  if (event === "COMPLETE_APPOINTMENT") {
    updates["stats.completedAppointments"] = profile.stats.completedAppointments + 1;
    updates["stats.totalAppointments"] = profile.stats.totalAppointments + 1;
  }

  await updateDoc(doc(db, "users", artistId), updates);

  return { xpAwarded, newTotalXP, newLevel, leveledUp, newBadges };
}

// ─── Streak Update ────────────────────────────────────────────────────────────

/**
 * Call this when an artist posts to their portfolio.
 * If they posted yesterday too, increment the streak.
 * If they missed a day, reset the streak to 1.
 */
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
    newStreak = streaks.postingStreak; // Already posted today — no change
  } else {
    newStreak = 1; // Missed days — reset
  }

  const longestStreak = Math.max(newStreak, streaks.longestPostingStreak);

  await updateDoc(doc(db, "users", artistId), {
    "gamification.streaks.postingStreak": newStreak,
    "gamification.streaks.longestPostingStreak": longestStreak,
    "gamification.streaks.lastPostDate": today,
  });

  // Award streak XP milestones
  if (newStreak === 7) await awardXP(artistId, "STREAK_7_DAYS");
  else if (newStreak === 30) await awardXP(artistId, "STREAK_30_DAYS");
  else if (newStreak === 90) await awardXP(artistId, "STREAK_90_DAYS");
}
