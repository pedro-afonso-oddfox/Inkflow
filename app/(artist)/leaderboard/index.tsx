/**
 * LEADERBOARD SCREEN
 *
 * Shows the top artists ranked by total XP.
 * Fetches live from Firestore — ordered by gamification.totalXP desc.
 */

import React from "react";
import { View, Text, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { TouchableOpacity } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Avatar } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { getLeaderboard, LeaderboardEntry } from "@services/firebase/firestore";
import { LEVEL_TITLES } from "@utils/constants";
import { useTranslation } from "react-i18next";

const RANK_COLORS = ["#f59e0b", "#94a3b8", "#b45309"];
const RANK_EMOJIS = ["🥇", "🥈", "🥉"];

function EntryRow({
  entry,
  rank,
  isMe,
}: {
  entry: LeaderboardEntry;
  rank: number;
  isMe: boolean;
}) {
  const { t } = useTranslation();
  const isTop3 = rank <= 3;
  const levelTitle = t(`artistBadges.levels.${entry.level}`, {
    defaultValue: LEVEL_TITLES[entry.level] ?? t("artistLeaderboard.levelFallback", { level: entry.level }),
  });

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: isMe ? "#3A1D17" : "#1C1A18",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: isMe ? "#E8553F" : "#34302B",
        marginBottom: 8,
        gap: 12,
      }}
    >
      {/* Rank */}
      <View style={{ width: 32, alignItems: "center" }}>
        {isTop3 ? (
          <Text style={{ fontSize: 22 }}>{RANK_EMOJIS[rank - 1]}</Text>
        ) : (
          <Text
            style={{
              color: "#8A8378",
              fontSize: 14,
              fontWeight: "700",
            }}
          >
            {rank}
          </Text>
        )}
      </View>

      <Avatar uri={entry.avatarUrl} name={entry.displayName} size="sm" />

      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: isMe ? "#F2A595" : "#EDE6DA",
            fontSize: 15,
            fontWeight: "700",
          }}
          numberOfLines={1}
        >
          {entry.displayName}
          {isMe ? t("artistLeaderboard.you") : ""}
        </Text>
        <Text style={{ color: "#8A8378", fontSize: 12 }}>
          {t("artistLeaderboard.levelShort", { level: entry.level, title: levelTitle })}
        </Text>
      </View>

      <View style={{ alignItems: "flex-end" }}>
        <Text
          style={{
            color: isTop3 ? RANK_COLORS[rank - 1] : "#F07A66",
            fontSize: 15,
            fontWeight: "800",
          }}
        >
          {t("artistLeaderboard.xp", { xp: entry.totalXP.toLocaleString() })}
        </Text>
        {entry.badgeCount > 0 && (
          <Text style={{ color: "#8A8378", fontSize: 11 }}>
            {t("artistLeaderboard.badges", { count: entry.badgeCount })}
          </Text>
        )}
      </View>
    </View>
  );
}

export default function LeaderboardScreen() {
  const { t } = useTranslation();
  const me = useAuthStore(selectArtistProfile);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => getLeaderboard(20),
    staleTime: 5 * 60 * 1000, // 5 min
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginBottom: 20 }}>
          <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
        </TouchableOpacity>

        <Text accessibilityRole="header"
          style={{
            color: "#EDE6DA",
            fontSize: 26,
            fontWeight: "800",
            marginBottom: 4,
          }}
        >
          {t("artistLeaderboard.title")}
        </Text>
        <Text style={{ color: "#8A8378", fontSize: 13, marginBottom: 24 }}>
          {t("artistLeaderboard.subtitle")}
        </Text>

        {isLoading && (
          <View style={{ alignItems: "center", paddingTop: 60 }}>
            <ActivityIndicator color="#E8553F" />
          </View>
        )}

        {isError && (
          <Text style={{ color: "#ef4444", textAlign: "center", marginTop: 40 }}>
            {t("artistLeaderboard.loadError")}
          </Text>
        )}

        {data?.map((entry, i) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            rank={i + 1}
            isMe={entry.id === me?.id}
          />
        ))}

        {data?.length === 0 && (
          <View style={{ alignItems: "center", paddingTop: 60 }}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>🎯</Text>
            <Text style={{ color: "#A39C90", textAlign: "center" }}>
              {t("artistLeaderboard.empty")}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
