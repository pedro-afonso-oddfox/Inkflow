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
  const isTop3 = rank <= 3;
  const levelTitle = LEVEL_TITLES[entry.level] ?? `Level ${entry.level}`;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: isMe ? "#2e1065" : "#1A1A1A",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: isMe ? "#9333ea" : "#2E2E2E",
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
              color: "#525252",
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
            color: isMe ? "#c084fc" : "#FAFAFA",
            fontSize: 15,
            fontWeight: "700",
          }}
          numberOfLines={1}
        >
          {entry.displayName}
          {isMe ? " (you)" : ""}
        </Text>
        <Text style={{ color: "#525252", fontSize: 12 }}>
          Lv {entry.level} · {levelTitle}
        </Text>
      </View>

      <View style={{ alignItems: "flex-end" }}>
        <Text
          style={{
            color: isTop3 ? RANK_COLORS[rank - 1] : "#9333ea",
            fontSize: 15,
            fontWeight: "800",
          }}
        >
          {entry.totalXP.toLocaleString()} XP
        </Text>
        {entry.badgeCount > 0 && (
          <Text style={{ color: "#525252", fontSize: 11 }}>
            {entry.badgeCount} badge{entry.badgeCount !== 1 ? "s" : ""}
          </Text>
        )}
      </View>
    </View>
  );
}

export default function LeaderboardScreen() {
  const me = useAuthStore(selectArtistProfile);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => getLeaderboard(20),
    staleTime: 5 * 60 * 1000, // 5 min
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 20 }}>
          <Text style={{ color: "#9333ea", fontSize: 16 }}>← Back</Text>
        </TouchableOpacity>

        <Text
          style={{
            color: "#FAFAFA",
            fontSize: 26,
            fontWeight: "800",
            marginBottom: 4,
          }}
        >
          🏆 XP Leaderboard
        </Text>
        <Text style={{ color: "#525252", fontSize: 13, marginBottom: 24 }}>
          Top artists by total experience points
        </Text>

        {isLoading && (
          <View style={{ alignItems: "center", paddingTop: 60 }}>
            <ActivityIndicator color="#9333ea" />
          </View>
        )}

        {isError && (
          <Text style={{ color: "#ef4444", textAlign: "center", marginTop: 40 }}>
            Could not load leaderboard. Check your connection.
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
            <Text style={{ color: "#A3A3A3", textAlign: "center" }}>
              No artists on the leaderboard yet.{"\n"}Be the first!
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
