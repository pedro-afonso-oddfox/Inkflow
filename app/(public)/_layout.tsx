/**
 * PUBLIC SPACE LAYOUT
 *
 * 📚 LESSON: This is a Tab navigator — it renders a bottom tab bar
 * with icons for each main section of the public space.
 *
 * Expo Router's Tabs component reads the files in this directory
 * and creates a tab for each one. The `tabBarIcon` prop controls the icon.
 *
 * We're using emoji as icons for now — in a production app you'd use
 * a library like @expo/vector-icons (already included with Expo).
 */

import { Tabs } from "expo-router";
import { Text } from "react-native";

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: focused ? 22 : 19, opacity: focused ? 1 : 0.5 }}>
      {emoji}
    </Text>
  );
}

export default function PublicLayout() {
  return (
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
        name="explore/index"
        options={{
          title: "Explore",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🔍" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="map/index"
        options={{
          title: "Map",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🗺️" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="search/index"
        options={{
          title: "Search",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="✨" focused={focused} />
          ),
        }}
      />
      {/* Hidden screens — navigable but not shown in tab bar */}
      <Tabs.Screen name="explore/[artistId]/index" options={{ href: null }} />
      <Tabs.Screen name="request/[artistId]" options={{ href: null }} />
    </Tabs>
  );
}
