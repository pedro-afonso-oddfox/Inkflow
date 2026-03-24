/**
 * useGamification HOOK
 *
 * 📚 LESSON: This hook wraps the gamification service with two extra things:
 *
 * 1. It shows a level-up celebration Alert automatically — so every screen
 *    that awards XP gets the celebration for free without extra code.
 *
 * 2. It invalidates the auth store's user object after an XP award so the
 *    XP progress bar in the tab bar reflects the change immediately.
 *
 * Usage:
 *   const { award } = useGamification();
 *   await award('COMPLETE_APPOINTMENT');  // that's it — XP written, celebration shown
 */

import { useCallback } from "react";
import { Alert } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { awardXP, updatePostingStreak, awardClientLoyalty, XPAwardResult, ClientLoyaltyResult } from "@services/gamification";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { fetchUserProfile } from "@services/firebase/auth";
import { XP_REWARDS, LEVEL_TITLES } from "@utils/constants";
import { UserRole } from "@/types/models";

export function useGamification() {
  const artist = useAuthStore(selectArtistProfile);
  const { setUser, user } = useAuthStore();
  const queryClient = useQueryClient();

  /**
   * Award XP for an event, show a level-up modal if the artist levelled up,
   * and refresh the user profile in Zustand so the XP bar updates.
   */
  const award = useCallback(
    async (event: keyof typeof XP_REWARDS): Promise<XPAwardResult | null> => {
      if (!artist) return null;

      try {
        const result = await awardXP(artist.id, event);

        // Refresh the user in Zustand so the XP progress bar updates immediately
        const updatedProfile = await fetchUserProfile(artist.id, UserRole.ARTIST);
        if (updatedProfile) setUser(updatedProfile);

        // Show level-up celebration
        if (result.leveledUp) {
          const title = LEVEL_TITLES[result.newLevel] ?? `Level ${result.newLevel}`;
          Alert.alert(
            "🎉 Level Up!",
            `You reached Level ${result.newLevel}: ${title}!\n\n+${result.xpAwarded} XP`,
            [{ text: "Let's go! 🚀", style: "default" }]
          );
        }

        // Show new badge unlocks
        if (result.newBadges.length > 0) {
          const names = result.newBadges.map((b) => `• ${b.name}`).join("\n");
          setTimeout(() => {
            Alert.alert(
              result.newBadges.length === 1 ? "🏆 New Badge!" : "🏆 New Badges!",
              `${names}\n\n+${result.xpAwarded} XP`,
              [{ text: "Nice!", style: "default" }]
            );
          }, result.leveledUp ? 2000 : 0); // Delay if level-up already showing
        }

        return result;
      } catch (err) {
        console.error("[Gamification] Failed to award XP:", err);
        return null;
      }
    },
    [artist, setUser]
  );

  /**
   * Call this when the artist posts to their portfolio.
   * Updates the posting streak and awards milestone XP.
   */
  const recordPortfolioPost = useCallback(async () => {
    if (!artist) return;
    try {
      await updatePostingStreak(artist.id);
      await award("POST_PORTFOLIO");
    } catch (err) {
      console.error("[Gamification] Streak update failed:", err);
    }
  }, [artist, award]);

  /**
   * Award loyalty points to a client (e.g. after completing a session).
   * Shows a level-up alert if the client levelled up.
   */
  const awardClient = useCallback(
    async (
      clientId: string,
      event: Parameters<typeof awardClientLoyalty>[1],
      artistId?: string
    ): Promise<ClientLoyaltyResult | null> => {
      try {
        const result = await awardClientLoyalty(clientId, event, artistId);
        if (result.leveledUp) {
          Alert.alert(
            "⭐ Client Level Up!",
            `${clientId} reached Level ${result.newLevel}!\n\n+${result.pointsAwarded} pts`,
            [{ text: "Nice!", style: "default" }]
          );
        }
        return result;
      } catch (err) {
        console.error("[Gamification] Failed to award client loyalty:", err);
        return null;
      }
    },
    []
  );

  return { award, recordPortfolioPost, awardClient };
}
