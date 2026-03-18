import React from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { Avatar } from "@components/ui";

const ITEMS = [
  { emoji: "💬", label: "Inbox",     route: "/(artist)/inbox"     },
  { emoji: "📅", label: "Slots",     route: "/(artist)/slots"     },
  { emoji: "🎨", label: "Portfolio", route: "/(artist)/portfolio" },
  { emoji: "✈️", label: "Trips",     route: "/(artist)/trips"     },
  { emoji: "🏆", label: "Badges",    route: "/(artist)/badges"    },
  { emoji: "⚙️", label: "Settings",  route: "/(artist)/settings"  },
];

export default function MoreScreen() {
  const artist = useAuthStore(selectArtistProfile);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {/* Profile summary */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 28 }}>
          <Avatar uri={artist?.avatarUrl} name={artist?.displayName ?? "A"} size="lg" />
          <View>
            <Text style={{ color: "#FAFAFA", fontSize: 18, fontWeight: "800" }}>
              {artist?.displayName}
            </Text>
            <Text style={{ color: "#A3A3A3", fontSize: 13 }}>
              Level {artist?.gamification.level} · {artist?.baseCity}
            </Text>
          </View>
        </View>

        {/* Menu items */}
        {ITEMS.map((item) => (
          <TouchableOpacity
            key={item.label}
            onPress={() => router.push(item.route as any)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 16,
              backgroundColor: "#1A1A1A",
              borderRadius: 14,
              padding: 16,
              marginBottom: 10,
              borderWidth: 1,
              borderColor: "#2E2E2E",
            }}
          >
            <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
            <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "600", flex: 1 }}>
              {item.label}
            </Text>
            <Text style={{ color: "#525252", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
