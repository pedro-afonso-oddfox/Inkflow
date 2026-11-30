/**
 * PUBLIC SPACE LAYOUT
 *
 * 📚 LESSON: This is a Tab navigator — it renders a bottom tab bar
 * with icons for each main section of the public space.
 *
 * Expo Router's Tabs component reads the files in this directory
 * and creates a tab for each one. The `tabBarIcon` prop controls the icon.
 *
 * Icons are Feather stroke icons from @expo/vector-icons (see TabIcon).
 */

import { Tabs } from "expo-router";
import { TabIcon } from "@components/ui/TabIcon";
import { useTranslation } from "react-i18next";


export default function PublicLayout() {
  const { t } = useTranslation();
  return (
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
        name="explore/index"
        options={{
          title: t("navigation.explore"),
          tabBarIcon: ({ focused, color }) => <TabIcon name="search" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="map/index"
        options={{
          title: t("publicNav.map"),
          tabBarIcon: ({ focused, color }) => <TabIcon name="map" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="search/index"
        options={{
          title: t("common.search"),
          tabBarIcon: ({ focused, color }) => <TabIcon name="compass" color={color} focused={focused} />,
        }}
      />
      {/* Hidden screens — navigable but not shown in tab bar */}
      <Tabs.Screen name="explore/[artistId]/index" options={{ href: null }} />
      <Tabs.Screen name="request/[artistId]" options={{ href: null }} />
    </Tabs>
  );
}
