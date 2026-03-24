/**
 * ARTIST SPACE LAYOUT
 *
 * 📚 LESSON: The artist tab bar is custom — it shows a gamification XP bar
 * above the tabs so the artist always sees their progress.
 *
 * tabBarLabel with a component lets us customize what the label looks like,
 * including adding badges for unread counts.
 */

import React from "react";
import { View, Text } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";

function XPBar() {
  const artist = useAuthStore(selectArtistProfile);
  const { top } = useSafeAreaInsets();
  if (!artist) return null;

  const { currentXP, xpToNextLevel, level } = artist.gamification;
  const progress = Math.min(currentXP / xpToNextLevel, 1);

  return (
    <View
      style={{
        backgroundColor: "#0D0D0D",
        paddingHorizontal: 16,
        paddingTop: top + 8,
        paddingBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: "#1A1A1A",
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
        <Text style={{ color: "#9333ea", fontSize: 11, fontWeight: "700" }}>
          Level {level}
        </Text>
        <Text style={{ color: "#525252", fontSize: 11 }}>
          {currentXP} / {xpToNextLevel} XP
        </Text>
      </View>
      <View style={{ height: 3, backgroundColor: "#1A1A1A", borderRadius: 2 }}>
        <View
          style={{
            height: "100%",
            width: `${progress * 100}%`,
            backgroundColor: "#9333ea",
            borderRadius: 2,
          }}
        />
      </View>
    </View>
  );
}

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: focused ? 22 : 19, opacity: focused ? 1 : 0.5 }}>
      {emoji}
    </Text>
  );
}

export default function ArtistLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      <XPBar />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: "#0D0D0D",
            borderTopColor: "#2E2E2E",
            borderTopWidth: 1,
            paddingBottom: 4,
          },
          tabBarActiveTintColor: "#9333ea",
          tabBarInactiveTintColor: "#525252",
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        <Tabs.Screen
          name="dashboard/index"
          options={{ title: "Home", tabBarIcon: ({ focused }) => <TabIcon emoji="🏠" focused={focused} /> }}
        />
        <Tabs.Screen
          name="appointments/index"
          options={{ title: "Appointments", tabBarIcon: ({ focused }) => <TabIcon emoji="📅" focused={focused} /> }}
        />
        <Tabs.Screen
          name="clients/index"
          options={{ title: "Clients", tabBarIcon: ({ focused }) => <TabIcon emoji="👥" focused={focused} /> }}
        />
        <Tabs.Screen
          name="more/index"
          options={{
            title: "More",
            tabBarIcon: ({ focused }) => (
              <View style={{ flexDirection: "row", gap: 5, alignItems: "center", justifyContent: "center" }}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: focused ? "#9333ea" : "#FAFAFA" }} />
                ))}
              </View>
            ),
          }}
        />
        {/* Hidden screens — navigable but not in tab bar */}
        <Tabs.Screen name="slots/index" options={{ href: null }} />
        <Tabs.Screen name="appointments/[appointmentId]" options={{ href: null }} />
        <Tabs.Screen name="slots/new" options={{ href: null }} />
        <Tabs.Screen name="portfolio/index" options={{ href: null }} />
        <Tabs.Screen name="inbox/index" options={{ href: null }} />
        <Tabs.Screen name="clients/[clientId]/index" options={{ href: null }} />
        <Tabs.Screen name="inbox/[conversationId]" options={{ href: null }} />
        <Tabs.Screen name="trips/index" options={{ href: null }} />
        <Tabs.Screen name="badges/index" options={{ href: null }} />
        <Tabs.Screen name="leaderboard/index" options={{ href: null }} />
        <Tabs.Screen name="settings/index" options={{ href: null }} />
        <Tabs.Screen name="settings/edit-profile" options={{ href: null }} />
        <Tabs.Screen name="settings/base-location" options={{ href: null }} />
        <Tabs.Screen name="settings/notifications" options={{ href: null }} />
        <Tabs.Screen name="settings/pricing" options={{ href: null }} />
      </Tabs>
    </View>
  );
}
