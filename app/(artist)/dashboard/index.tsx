/**
 * ARTIST DASHBOARD
 *
 * The home screen for artists. Shows:
 * - Personalized greeting with level progress
 * - Pending appointment requests (needs attention!)
 * - Upcoming confirmed appointments
 * - Quick action buttons
 * - Streak & gamification summary
 */

import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, Card, Badge, Button } from "@components/ui";
import { SlotCard } from "@components/artist/SlotCard";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useAppointmentRequests } from "@hooks/useSlots";
import { AppointmentStatus } from "@/types/models";
import { LEVEL_TITLES } from "@utils/constants";
import { format } from "date-fns";

export default function ArtistDashboard() {
  const artist = useAuthStore(selectArtistProfile);
  const { data: allRequests, isLoading, refetch, isRefetching } = useAppointmentRequests(artist?.id);

  const pending = allRequests?.filter(
    (r) => r.status === AppointmentStatus.REQUESTED
  ) ?? [];
  const upcoming = allRequests?.filter(
    (r) => r.status === AppointmentStatus.CONFIRMED
  ) ?? [];

  const levelTitle = LEVEL_TITLES[artist?.gamification.level ?? 1] ?? "Artist";
  const streak = artist?.gamification.streaks.postingStreak ?? 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["top"]}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#9333ea" />
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, paddingBottom: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <TouchableOpacity onPress={() => router.push("/(artist)/settings")}>
              <Avatar uri={artist?.avatarUrl} name={artist?.displayName ?? "A"} size="md" />
            </TouchableOpacity>
            <View>
              <Text style={{ color: "#A3A3A3", fontSize: 13 }}>{greeting} 👋</Text>
              <Text style={{ color: "#FAFAFA", fontSize: 18, fontWeight: "800" }}>
                {artist?.displayName}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/(artist)/badges")}
            style={{ backgroundColor: "#1A1A1A", borderRadius: 12, padding: 10, borderWidth: 1, borderColor: "#2E2E2E" }}
          >
            <Text style={{ fontSize: 20 }}>🏆</Text>
          </TouchableOpacity>
        </View>

        {/* Stats row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingVertical: 12 }}
        >
          {[
            { emoji: "⏳", value: pending.length, label: "Pending", color: "#f59e0b" },
            { emoji: "✅", value: upcoming.length, label: "Confirmed", color: "#10b981" },
            { emoji: "🔥", value: streak, label: "Day Streak", color: "#f97316" },
            { emoji: "⭐", value: artist?.gamification.level ?? 1, label: levelTitle, color: "#9333ea" },
          ].map((stat) => (
            <View
              key={stat.label}
              style={{
                backgroundColor: "#1A1A1A",
                borderRadius: 14,
                padding: 14,
                minWidth: 90,
                borderWidth: 1,
                borderColor: "#2E2E2E",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 22, marginBottom: 4 }}>{stat.emoji}</Text>
              <Text style={{ color: stat.color, fontSize: 22, fontWeight: "800" }}>
                {stat.value}
              </Text>
              <Text style={{ color: "#A3A3A3", fontSize: 11, marginTop: 2 }}>{stat.label}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Quick actions */}
        <View style={{ paddingHorizontal: 16, marginBottom: 20 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity
              onPress={() => router.push("/(artist)/slots/new")}
              style={{ flex: 1, backgroundColor: "#9333ea", borderRadius: 14, padding: 16, alignItems: "center" }}
            >
              <Text style={{ fontSize: 24, marginBottom: 4 }}>📅</Text>
              <Text style={{ color: "#FAFAFA", fontSize: 13, fontWeight: "700" }}>New Slot</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push("/(artist)/trips")}
              style={{ flex: 1, backgroundColor: "#1A1A1A", borderRadius: 14, padding: 16, alignItems: "center", borderWidth: 1, borderColor: "#2E2E2E" }}
            >
              <Text style={{ fontSize: 24, marginBottom: 4 }}>✈️</Text>
              <Text style={{ color: "#FAFAFA", fontSize: 13, fontWeight: "700" }}>My Trips</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push("/(artist)/portfolio")}
              style={{ flex: 1, backgroundColor: "#1A1A1A", borderRadius: 14, padding: 16, alignItems: "center", borderWidth: 1, borderColor: "#2E2E2E" }}
            >
              <Text style={{ fontSize: 24, marginBottom: 4 }}>🖼️</Text>
              <Text style={{ color: "#FAFAFA", fontSize: 13, fontWeight: "700" }}>Portfolio</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Pending requests */}
        {pending.length > 0 && (
          <View style={{ marginBottom: 24 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, marginBottom: 12 }}>
              <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700" }}>
                🔔 Needs Your Attention
              </Text>
              <Badge label={`${pending.length}`} variant="warning" size="sm" />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {pending.map((req) => (
                <TouchableOpacity
                  key={req.id}
                  onPress={() => router.push("/(artist)/slots")}
                  style={{
                    width: 240,
                    backgroundColor: "#1A1A1A",
                    borderRadius: 14,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: "#f59e0b",
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }}>
                    <Avatar uri={req.clientAvatarUrl} name={req.clientName} size="sm" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#FAFAFA", fontSize: 14, fontWeight: "700" }} numberOfLines={1}>
                        {req.clientName}
                      </Text>
                      <Text style={{ color: "#A3A3A3", fontSize: 11 }}>
                        {format(req.createdAt, "MMM d, h:mm a")}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: "#A3A3A3", fontSize: 12, lineHeight: 18 }} numberOfLines={2}>
                    {req.tattooDescription}
                  </Text>
                  <View style={{ marginTop: 8 }}>
                    <Badge label="Awaiting response" variant="warning" size="sm" dot />
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Upcoming appointments */}
        <View style={{ paddingHorizontal: 16 }}>
          <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>
            📅 Upcoming Sessions
          </Text>
          {upcoming.length === 0 ? (
            <Card>
              <View style={{ alignItems: "center", paddingVertical: 20 }}>
                <Text style={{ fontSize: 32, marginBottom: 8 }}>😴</Text>
                <Text style={{ color: "#A3A3A3", textAlign: "center" }}>
                  No confirmed sessions yet.{"\n"}Add available slots to get bookings!
                </Text>
                <Button
                  variant="primary"
                  size="sm"
                  onPress={() => router.push("/(artist)/slots/new")}
                  style={{ marginTop: 16 }}
                >
                  Add a Slot
                </Button>
              </View>
            </Card>
          ) : (
            upcoming.slice(0, 5).map((req) => (
              <Card key={req.id} onPress={() => router.push("/(artist)/slots")}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Avatar uri={req.clientAvatarUrl} name={req.clientName} size="md" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
                      {req.clientName}
                    </Text>
                    <Text style={{ color: "#A3A3A3", fontSize: 12 }} numberOfLines={1}>
                      {req.tattooDescription}
                    </Text>
                  </View>
                  <Badge label="Confirmed" variant="success" size="sm" />
                </View>
              </Card>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
