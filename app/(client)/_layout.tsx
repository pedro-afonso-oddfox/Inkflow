import { Tabs } from "expo-router";
import { Text } from "react-native";

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: focused ? 22 : 19, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
}

export default function ClientLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: "#0D0D0D", borderTopColor: "#2E2E2E", borderTopWidth: 1 },
        tabBarActiveTintColor: "#9333ea",
        tabBarInactiveTintColor: "#525252",
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="appointments/index" options={{ title: "Bookings", tabBarIcon: ({ focused }) => <TabIcon emoji="📅" focused={focused} /> }} />
      <Tabs.Screen name="artists" options={{ title: "Artists", tabBarIcon: ({ focused }) => <TabIcon emoji="🎨" focused={focused} /> }} />
      <Tabs.Screen name="map/index" options={{ title: "Map", tabBarIcon: ({ focused }) => <TabIcon emoji="🗺️" focused={focused} /> }} />
      <Tabs.Screen name="messages/index" options={{ title: "Messages", tabBarIcon: ({ focused }) => <TabIcon emoji="💬" focused={focused} /> }} />
      <Tabs.Screen name="profile/index" options={{ title: "Profile", tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} /> }} />
      <Tabs.Screen name="loyalty/index" options={{ href: null }} />
      <Tabs.Screen name="messages/[conversationId]" options={{ href: null }} />
      <Tabs.Screen name="appointments/[appointmentId]/index" options={{ href: null }} />
      <Tabs.Screen name="profile/edit" options={{ href: null }} />
      <Tabs.Screen name="profile/notifications" options={{ href: null }} />
    </Tabs>
  );
}
