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
import { useTranslation } from "react-i18next";
import { TabIcon } from "@components/ui/TabIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";

function XPBar() {
  const artist = useAuthStore(selectArtistProfile);
  const { top } = useSafeAreaInsets();
  const { t } = useTranslation();
  if (!artist) return null;

  const { currentXP, xpToNextLevel, level } = artist.gamification;
  const progress = Math.min(currentXP / xpToNextLevel, 1);

  return (
    <View
      style={{
        backgroundColor: "#121110",
        paddingHorizontal: 16,
        paddingTop: top + 8,
        paddingBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: "#1C1A18",
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
        <Text style={{ color: "#F07A66", fontSize: 11, fontWeight: "700" }}>
          {t("artistNav.level", { level })}
        </Text>
        <Text style={{ color: "#8A8378", fontSize: 11 }}>
          {t("artistNav.xp", { current: currentXP, max: xpToNextLevel })}
        </Text>
      </View>
      <View style={{ height: 3, backgroundColor: "#1C1A18", borderRadius: 2 }}>
        <View
          style={{
            height: "100%",
            width: `${progress * 100}%`,
            backgroundColor: "#C8402B",
            borderRadius: 2,
          }}
        />
      </View>
    </View>
  );
}


export default function ArtistLayout() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, backgroundColor: "#121110" }}>
      <XPBar />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: "#121110",
            borderTopColor: "#34302B",
            borderTopWidth: 1,
            paddingBottom: 4,
          },
          tabBarActiveTintColor: "#F07A66",
          tabBarInactiveTintColor: "#8A8378",
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        <Tabs.Screen
          name="dashboard/index"
          options={{ title: t("artistNav.home"), tabBarIcon: ({ focused, color }) => <TabIcon name="home" color={color} focused={focused} /> }}
        />
        <Tabs.Screen
          name="appointments/index"
          options={{ title: t("artistNav.appointments"), tabBarIcon: ({ focused, color }) => <TabIcon name="calendar" color={color} focused={focused} /> }}
        />
        <Tabs.Screen
          name="clients/index"
          options={{ title: t("artistNav.clients"), tabBarIcon: ({ focused, color }) => <TabIcon name="users" color={color} focused={focused} /> }}
        />
        <Tabs.Screen
          name="more/index"
          options={{
            title: t("artistNav.more"),
            tabBarIcon: ({ focused }) => (
              <View style={{ flexDirection: "row", gap: 5, alignItems: "center", justifyContent: "center" }}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: focused ? "#C8402B" : "#EDE6DA" }} />
                ))}
              </View>
            ),
          }}
        />
        {/* Hidden screens — navigable but not in tab bar */}
        <Tabs.Screen name="slots/index" options={{ href: null }} />
        <Tabs.Screen name="healing/[appointmentId]" options={{ href: null }} />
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
        <Tabs.Screen name="settings/payouts" options={{ href: null }} />
        <Tabs.Screen name="settings/language" options={{ href: null }} />
        <Tabs.Screen name="flash/index" options={{ href: null }} />
      </Tabs>
    </View>
  );
}
