/**
 * CLIENT LOYALTY / REWARDS SCREEN
 *
 * Shows the client's gamification progress — loyalty points, level, badges.
 * 📚 LESSON: Loyalty programs increase client retention. Clients who see
 * their progress are more likely to return to the same artist.
 */

import React from "react";
import { View, Text, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, Badge } from "@components/ui";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { BadgeRarity } from "@/types/models";

const RARITY_COLORS: Record<BadgeRarity, { bg: string; text: string; border: string }> = {
  common: { bg: "#1A1A1A", text: "#A3A3A3", border: "#2E2E2E" },
  rare: { bg: "#0c1a2e", text: "#38bdf8", border: "#0284c7" },
  epic: { bg: "#2e1065", text: "#c084fc", border: "#9333ea" },
  legendary: { bg: "#422006", text: "#f59e0b", border: "#d97706" },
};

const LEVEL_TITLES: Record<number, string> = {
  1: "Ink Curious",
  2: "Ink Lover",
  3: "Tattoo Enthusiast",
  4: "Collector",
  5: "Devoted",
  6: "Legend",
};

export default function ClientLoyaltyScreen() {
  const client = useAuthStore(selectClientProfile);
  if (!client) return null;

  const { loyaltyPoints, level, badges, visitCount, referralCount } = client.gamification;
  const levelTitle = LEVEL_TITLES[level] ?? "Collector";
  const nextLevelPoints = level * 500;
  const progress = Math.min(loyaltyPoints / nextLevelPoints, 1);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={{ color: "#FAFAFA", fontSize: 22, fontWeight: "800", marginBottom: 24 }}>
          My Rewards
        </Text>

        {/* Level card */}
        <View style={{ backgroundColor: "#1A1A1A", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#9333ea33", marginBottom: 20, alignItems: "center" }}>
          <View style={{ backgroundColor: "#2e1065", borderRadius: 50, width: 80, height: 80, alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
            <Text style={{ color: "#c084fc", fontSize: 28, fontWeight: "800" }}>{level}</Text>
          </View>
          <Text style={{ color: "#9333ea", fontSize: 13, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>Level {level}</Text>
          <Text style={{ color: "#FAFAFA", fontSize: 24, fontWeight: "800", marginBottom: 16 }}>{levelTitle}</Text>
          <View style={{ width: "100%", marginBottom: 8 }}>
            <View style={{ height: 8, backgroundColor: "#252525", borderRadius: 4 }}>
              <View style={{ height: "100%", width: `${progress * 100}%`, backgroundColor: "#9333ea", borderRadius: 4 }} />
            </View>
          </View>
          <Text style={{ color: "#A3A3A3", fontSize: 13 }}>{loyaltyPoints} / {nextLevelPoints} points</Text>
        </View>

        {/* Stats */}
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          {[
            { emoji: "🎨", value: visitCount, label: "Sessions" },
            { emoji: "⭐", value: loyaltyPoints, label: "Points" },
            { emoji: "🤝", value: referralCount, label: "Referrals" },
          ].map((stat) => (
            <Card key={stat.label} style={{ flex: 1, alignItems: "center" as any }}>
              <Text style={{ fontSize: 22, marginBottom: 4 }}>{stat.emoji}</Text>
              <Text style={{ color: "#9333ea", fontSize: 20, fontWeight: "800" }}>{stat.value}</Text>
              <Text style={{ color: "#A3A3A3", fontSize: 11 }}>{stat.label}</Text>
            </Card>
          ))}
        </View>

        {/* How to earn */}
        <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          ⚡ How to Earn Points
        </Text>
        <Card style={{ marginBottom: 24 }}>
          {[
            { label: "Complete a tattoo session", points: 100 },
            { label: "Return to same artist", points: 50 },
            { label: "Refer a friend", points: 150 },
            { label: "Leave a review", points: 25 },
            { label: "Complete your profile", points: 50 },
          ].map((item, i, arr) => (
            <View key={item.label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: i < arr.length - 1 ? 1 : 0, borderBottomColor: "#252525" }}>
              <Text style={{ color: "#A3A3A3", fontSize: 13 }}>{item.label}</Text>
              <Text style={{ color: "#9333ea", fontSize: 13, fontWeight: "700" }}>+{item.points}</Text>
            </View>
          ))}
        </Card>

        {/* Badges */}
        <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          🏆 Badges ({badges.length})
        </Text>
        {badges.length === 0 ? (
          <Card>
            <View style={{ alignItems: "center", paddingVertical: 20 }}>
              <Text style={{ fontSize: 40, marginBottom: 8 }}>🎯</Text>
              <Text style={{ color: "#A3A3A3", textAlign: "center" }}>
                Book your first appointment to start earning badges!
              </Text>
            </View>
          </Card>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {badges.map((badge) => {
              const rarity = RARITY_COLORS[badge.rarity];
              return (
                <View key={badge.id} style={{ backgroundColor: rarity.bg, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: rarity.border, alignItems: "center", minWidth: 100 }}>
                  <Text style={{ fontSize: 32, marginBottom: 6 }}>{badge.iconUrl}</Text>
                  <Text style={{ color: rarity.text, fontSize: 12, fontWeight: "700", textAlign: "center" }}>{badge.name}</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
