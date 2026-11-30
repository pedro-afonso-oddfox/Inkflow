import { Tabs } from "expo-router";
import { TabIcon } from "@components/ui/TabIcon";


export default function ClientLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: "#121110", borderTopColor: "#34302B", borderTopWidth: 1 },
        tabBarActiveTintColor: "#F07A66",
        tabBarInactiveTintColor: "#8A8378",
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="appointments/index" options={{ title: "Bookings", tabBarIcon: ({ focused, color }) => <TabIcon name="calendar" color={color} focused={focused} /> }} />
      <Tabs.Screen name="flash/index" options={{ title: "Flash", tabBarIcon: ({ focused, color }) => <TabIcon name="zap" color={color} focused={focused} /> }} />
      <Tabs.Screen name="artists" options={{ title: "Artists", tabBarIcon: ({ focused, color }) => <TabIcon name="pen-tool" color={color} focused={focused} /> }} />
      <Tabs.Screen name="map/index" options={{ title: "Map", tabBarIcon: ({ focused, color }) => <TabIcon name="map" color={color} focused={focused} /> }} />
      <Tabs.Screen name="messages/index" options={{ title: "Messages", tabBarIcon: ({ focused, color }) => <TabIcon name="message-circle" color={color} focused={focused} /> }} />
      <Tabs.Screen name="profile/index" options={{ title: "Profile", tabBarIcon: ({ focused, color }) => <TabIcon name="user" color={color} focused={focused} /> }} />
      <Tabs.Screen name="loyalty/index" options={{ href: null }} />
      <Tabs.Screen name="arrivals/index" options={{ href: null }} />
      <Tabs.Screen name="body/index" options={{ href: null }} />
      <Tabs.Screen name="healing/[appointmentId]" options={{ href: null }} />
      <Tabs.Screen name="messages/[conversationId]" options={{ href: null }} />
      <Tabs.Screen name="appointments/[appointmentId]/index" options={{ href: null }} />
      <Tabs.Screen name="profile/edit" options={{ href: null }} />
      <Tabs.Screen name="profile/notifications" options={{ href: null }} />
    </Tabs>
  );
}
