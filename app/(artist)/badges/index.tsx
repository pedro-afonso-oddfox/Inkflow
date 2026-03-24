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

const RARITY_COLORS: Record<BadgeRarity, { bg: string; text: string; border: string }> = {
  common: { bg: "#1A1A1A", text: "#A3A3A3", border: "#2E2E2E" },
  rare: { bg: "#0c1a2e", text: "#38bdf8", border: "#0284c7" },
  epic: { bg: "#2e1065", text: "#c084fc", border: "#9333ea" },
  legendary: { bg: "#422006", text: "#f59e0b", border: "#d97706" },
};

const XP_EVENT_LIST = Object.entries(XP_REWARDS).map(([key, xp]) => ({
  key,
  label: key.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  xp,
}));

export default function BadgesScreen() {
  const artist = useAuthStore(selectArtistProfile);
  if (!artist) return null;

  const { level, currentXP, xpToNextLevel, badges, streaks } = artist.gamification;
  const levelTitle = LEVEL_TITLES[level] ?? "Artist";
  const progress = Math.min(currentXP / xpToNextLevel, 1);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      <ScrollView testID="badges-scroll" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 20 }}>
          <Text style={{ color: "#9333ea", fontSize: 16 }}>← Back</Text>
        </TouchableOpacity>

        {/* Level card */}
        <View
          style={{
            backgroundColor: "#1A1A1A",
            borderRadius: 20,
            padding: 20,
            borderWidth: 1,
            borderColor: "#9333ea33",
            marginBottom: 20,
            alignItems: "center",
          }}
        >
          <View style={{ backgroundColor: "#2e1065", borderRadius: 50, width: 80, height: 80, alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
            <Text style={{ color: "#c084fc", fontSize: 28, fontWeight: "800" }}>
              {level}
            </Text>
          </View>
          <Text style={{ color: "#9333ea", fontSize: 13, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>
            Level {level}
          </Text>
          <Text style={{ color: "#FAFAFA", fontSize: 24, fontWeight: "800", marginBottom: 16 }}>
            {levelTitle}
          </Text>

          {/* XP bar */}
          <View style={{ width: "100%", marginBottom: 8 }}>
            <View style={{ height: 8, backgroundColor: "#252525", borderRadius: 4 }}>
              <View style={{ height: "100%", width: `${progress * 100}%`, backgroundColor: "#9333ea", borderRadius: 4 }} />
            </View>
          </View>
          <Text style={{ color: "#A3A3A3", fontSize: 13 }}>
            {currentXP} / {xpToNextLevel} XP to Level {level + 1}
          </Text>
        </View>

        {/* Streaks */}
        <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          🔥 Streaks
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          <Card style={{ flex: 1, alignItems: "center" as any }}>
            <Text style={{ color: "#f97316", fontSize: 28, fontWeight: "800" }}>
              {streaks.postingStreak}
            </Text>
            <Text style={{ color: "#A3A3A3", fontSize: 12 }}>Day posting streak</Text>
            <Text style={{ color: "#525252", fontSize: 11, marginTop: 2 }}>
              Best: {streaks.longestPostingStreak}
            </Text>
          </Card>
          <Card style={{ flex: 1, alignItems: "center" as any }}>
            <Text style={{ color: "#10b981", fontSize: 28, fontWeight: "800" }}>
              {streaks.bookingStreak}
            </Text>
            <Text style={{ color: "#A3A3A3", fontSize: 12 }}>Week booking streak</Text>
          </Card>
        </View>

        {/* Badges */}
        <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          🏆 Badges ({badges.length})
        </Text>
        {badges.length === 0 ? (
          <Card style={{ marginBottom: 24 }}>
            <View style={{ alignItems: "center", paddingVertical: 20 }}>
              <Text style={{ fontSize: 40, marginBottom: 8 }}>🎯</Text>
              <Text style={{ color: "#A3A3A3", textAlign: "center" }}>
                Complete appointments, post your work, and connect integrations to earn badges!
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
                    {badge.name}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Leaderboard link */}
        <TouchableOpacity
          onPress={() => router.push("/(artist)/leaderboard" as any)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#1A1A1A",
            borderRadius: 12,
            padding: 16,
            borderWidth: 1,
            borderColor: "#2E2E2E",
            marginBottom: 24,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 24 }}>🏆</Text>
            <View>
              <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
                XP Leaderboard
              </Text>
              <Text style={{ color: "#525252", fontSize: 12 }}>
                See how you rank vs. other artists
              </Text>
            </View>
          </View>
          <Text style={{ color: "#9333ea", fontSize: 18 }}>›</Text>
        </TouchableOpacity>

        {/* How to earn XP */}
        <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          ⚡ How to Earn XP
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
                borderBottomColor: "#252525",
              }}
            >
              <Text style={{ color: "#A3A3A3", fontSize: 13, flex: 1 }}>{event.label}</Text>
              <Text style={{ color: "#9333ea", fontSize: 13, fontWeight: "700" }}>
                +{event.xp} XP
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
