/**
 * BADGES & GAMIFICATION SCREEN
 *
 * Shows the artist's level, XP, streaks, and earned badges.
 * 📚 LESSON: Gamification increases engagement.
 * Seeing your progress clearly motivates you to keep posting and booking.
 */

import React from "react";
import { View, Text, ScrollView, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { TouchableOpacity } from "react-native";
import { Card } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { LEVEL_TITLES, XP_REWARDS } from "@utils/constants";
import { BadgeRarity } from "@/types/models";
import { useTranslation } from "react-i18next";

const RARITY_COLORS: Record<BadgeRarity, { bg: string; text: string; border: string }> = {
  common: { bg: "#1C1A18", text: "#A39C90", border: "#34302B" },
  rare: { bg: "#0c1a2e", text: "#38bdf8", border: "#0284c7" },
  epic: { bg: "#3A1D17", text: "#F2A595", border: "#E8553F" },
  legendary: { bg: "#422006", text: "#f59e0b", border: "#d97706" },
};

const XP_EVENT_LIST = Object.entries(XP_REWARDS).map(([key, xp]) => ({
  key,
  label: key.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  xp,
}));

export default function BadgesScreen() {
  const { t } = useTranslation();
  const artist = useAuthStore(selectArtistProfile);
  if (!artist) return null;

  const { level, currentXP, xpToNextLevel, badges, streaks } = artist.gamification;
  const levelTitle = t(`artistBadges.levels.${level}`, { defaultValue: LEVEL_TITLES[level] ?? t("artistBadges.defaultLevelTitle") });
  const progress = Math.min(currentXP / xpToNextLevel, 1);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      <ScrollView testID="badges-scroll" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginBottom: 20 }}>
          <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
        </TouchableOpacity>

        {/* Level card */}
        <View
          style={{
            backgroundColor: "#1C1A18",
            borderRadius: 20,
            padding: 20,
            borderWidth: 1,
            borderColor: "#E8553F33",
            marginBottom: 20,
            alignItems: "center",
          }}
        >
          <View style={{ backgroundColor: "#3A1D17", borderRadius: 50, width: 80, height: 80, alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
            <Text style={{ color: "#F2A595", fontSize: 28, fontWeight: "800" }}>
              {level}
            </Text>
          </View>
          <Text style={{ color: "#F07A66", fontSize: 13, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>
            {t("artistBadges.level", { level })}
          </Text>
          <Text style={{ color: "#EDE6DA", fontSize: 24, fontWeight: "800", marginBottom: 16 }}>
            {levelTitle}
          </Text>

          {/* XP bar */}
          <View style={{ width: "100%", marginBottom: 8 }}>
            <View style={{ height: 8, backgroundColor: "#26231F", borderRadius: 4 }}>
              <View style={{ height: "100%", width: `${progress * 100}%`, backgroundColor: "#C8402B", borderRadius: 4 }} />
            </View>
          </View>
          <Text style={{ color: "#A39C90", fontSize: 13 }}>
            {t("artistBadges.xpToNext", { current: currentXP, target: xpToNextLevel, next: level + 1 })}
          </Text>
        </View>

        {/* Streaks */}
        <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          {t("artistBadges.streaks")}
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          <Card style={{ flex: 1, alignItems: "center" as any }}>
            <Text style={{ color: "#f97316", fontSize: 28, fontWeight: "800" }}>
              {streaks.postingStreak}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 12 }}>{t("artistBadges.postingStreak")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 11, marginTop: 2 }}>
              {t("artistBadges.best", { count: streaks.longestPostingStreak })}
            </Text>
          </Card>
          <Card style={{ flex: 1, alignItems: "center" as any }}>
            <Text style={{ color: "#10b981", fontSize: 28, fontWeight: "800" }}>
              {streaks.bookingStreak}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 12 }}>{t("artistBadges.bookingStreak")}</Text>
          </Card>
        </View>

        {/* Badges */}
        <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          {t("artistBadges.badgesHeading", { count: badges.length })}
        </Text>
        {badges.length === 0 ? (
          <Card style={{ marginBottom: 24 }}>
            <View style={{ alignItems: "center", paddingVertical: 20 }}>
              <Text style={{ fontSize: 40, marginBottom: 8 }}>🎯</Text>
              <Text style={{ color: "#A39C90", textAlign: "center" }}>
                {t("artistBadges.emptyBadges")}
              </Text>
            </View>
          </Card>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 24 }}>
            {badges.map((badge) => {
              const rarity = RARITY_COLORS[badge.rarity];
              return (
                <View
                  key={badge.id}
                  style={{
                    backgroundColor: rarity.bg,
                    borderRadius: 14,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: rarity.border,
                    alignItems: "center",
                    minWidth: 100,
                  }}
                >
                  <Text style={{ fontSize: 32, marginBottom: 6 }}>{badge.iconUrl}</Text>
                  <Text style={{ color: rarity.text, fontSize: 12, fontWeight: "700", textAlign: "center" }}>
                    {t(`artistBadges.badgeNames.${badge.slug}`, { defaultValue: badge.name })}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Leaderboard link */}
        <TouchableOpacity accessibilityRole="button"
          onPress={() => router.push("/(artist)/leaderboard" as any)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#1C1A18",
            borderRadius: 12,
            padding: 16,
            borderWidth: 1,
            borderColor: "#34302B",
            marginBottom: 24,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 24 }}>🏆</Text>
            <View>
              <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>
                {t("artistBadges.leaderboardTitle")}
              </Text>
              <Text style={{ color: "#8A8378", fontSize: 12 }}>
                {t("artistBadges.leaderboardSubtitle")}
              </Text>
            </View>
          </View>
          <Text style={{ color: "#F07A66", fontSize: 18 }}>›</Text>
        </TouchableOpacity>

        {/* How to earn XP */}
        <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          {t("artistBadges.howToEarn")}
        </Text>
        <Card>
          {XP_EVENT_LIST.map((event, i) => (
            <View
              key={event.key}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                paddingVertical: 10,
                borderBottomWidth: i < XP_EVENT_LIST.length - 1 ? 1 : 0,
                borderBottomColor: "#26231F",
              }}
            >
              <Text style={{ color: "#A39C90", fontSize: 13, flex: 1 }}>{t(`artistBadges.xpEvents.${event.key}`, { defaultValue: event.label })}</Text>
              <Text style={{ color: "#F07A66", fontSize: 13, fontWeight: "700" }}>
                {t("artistBadges.xpAmount", { xp: event.xp })}
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
