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
import { useTranslation } from "react-i18next";

const RARITY_COLORS: Record<BadgeRarity, { bg: string; text: string; border: string }> = {
  common: { bg: "#1C1A18", text: "#A39C90", border: "#34302B" },
  rare: { bg: "#0c1a2e", text: "#38bdf8", border: "#0284c7" },
  epic: { bg: "#3A1D17", text: "#F2A595", border: "#E8553F" },
  legendary: { bg: "#422006", text: "#f59e0b", border: "#d97706" },
};

const LEVEL_TITLE_KEYS: Record<number, string> = {
  1: "clientLoyalty.levels.inkCurious",
  2: "clientLoyalty.levels.inkLover",
  3: "clientLoyalty.levels.enthusiast",
  4: "clientLoyalty.levels.collector",
  5: "clientLoyalty.levels.devoted",
  6: "clientLoyalty.levels.legend",
};

export default function ClientLoyaltyScreen() {
  const { t } = useTranslation();
  const client = useAuthStore(selectClientProfile);
  if (!client) return null;

  const { loyaltyPoints, level, badges, visitCount, referralCount } = client.gamification;
  const levelTitle = t(LEVEL_TITLE_KEYS[level] ?? "clientLoyalty.levels.collector");
  const nextLevelPoints = level * 500;
  const progress = Math.min(loyaltyPoints / nextLevelPoints, 1);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 24 }}>
          {t("clientLoyalty.title")}
        </Text>

        {/* Level card */}
        <View style={{ backgroundColor: "#1C1A18", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#E8553F33", marginBottom: 20, alignItems: "center" }}>
          <View style={{ backgroundColor: "#3A1D17", borderRadius: 50, width: 80, height: 80, alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
            <Text style={{ color: "#F2A595", fontSize: 28, fontWeight: "800" }}>{level}</Text>
          </View>
          <Text style={{ color: "#F07A66", fontSize: 13, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>{t("clientLoyalty.level", { level })}</Text>
          <Text style={{ color: "#EDE6DA", fontSize: 24, fontWeight: "800", marginBottom: 16 }}>{levelTitle}</Text>
          <View style={{ width: "100%", marginBottom: 8 }}>
            <View style={{ height: 8, backgroundColor: "#26231F", borderRadius: 4 }}>
              <View style={{ height: "100%", width: `${progress * 100}%`, backgroundColor: "#C8402B", borderRadius: 4 }} />
            </View>
          </View>
          <Text style={{ color: "#A39C90", fontSize: 13 }}>{t("clientLoyalty.pointsProgress", { points: loyaltyPoints, total: nextLevelPoints })}</Text>
        </View>

        {/* Stats */}
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          {[
            { emoji: "🎨", value: visitCount, label: t("clientLoyalty.sessions") },
            { emoji: "⭐", value: loyaltyPoints, label: t("clientLoyalty.points") },
            { emoji: "🤝", value: referralCount, label: t("clientLoyalty.referrals") },
          ].map((stat) => (
            <Card key={stat.label} style={{ flex: 1, alignItems: "center" as any }}>
              <Text style={{ fontSize: 22, marginBottom: 4 }}>{stat.emoji}</Text>
              <Text style={{ color: "#F07A66", fontSize: 20, fontWeight: "800" }}>{stat.value}</Text>
              <Text style={{ color: "#A39C90", fontSize: 11 }}>{stat.label}</Text>
            </Card>
          ))}
        </View>

        {/* How to earn */}
        <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          ⚡ {t("clientLoyalty.howToEarn")}
        </Text>
        <Card style={{ marginBottom: 24 }}>
          {[
            { label: t("clientLoyalty.earn.completeSession"), points: 100 },
            { label: t("clientLoyalty.earn.returnArtist"), points: 50 },
            { label: t("clientLoyalty.earn.referFriend"), points: 150 },
            { label: t("clientLoyalty.earn.leaveReview"), points: 25 },
            { label: t("clientLoyalty.earn.completeProfile"), points: 50 },
          ].map((item, i, arr) => (
            <View key={item.label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: i < arr.length - 1 ? 1 : 0, borderBottomColor: "#26231F" }}>
              <Text style={{ color: "#A39C90", fontSize: 13 }}>{item.label}</Text>
              <Text style={{ color: "#F07A66", fontSize: 13, fontWeight: "700" }}>+{item.points}</Text>
            </View>
          ))}
        </Card>

        {/* Badges */}
        <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
          🏆 {t("clientLoyalty.badgesCount", { count: badges.length })}
        </Text>
        {badges.length === 0 ? (
          <Card>
            <View style={{ alignItems: "center", paddingVertical: 20 }}>
              <Text style={{ fontSize: 40, marginBottom: 8 }}>🎯</Text>
              <Text style={{ color: "#A39C90", textAlign: "center" }}>
                {t("clientLoyalty.noBadges")}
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
