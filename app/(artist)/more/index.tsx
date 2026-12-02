import React from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { Avatar } from "@components/ui";
import { useTranslation } from "react-i18next";

const ITEMS = [
  { emoji: "💬", labelKey: "artistNav.menu.inbox",     route: "/(artist)/inbox"     },
  { emoji: "📅", labelKey: "artistNav.menu.slots",     route: "/(artist)/slots"     },
  { emoji: "⚡", labelKey: "artistNav.menu.flash",     route: "/(artist)/flash"     },
  { emoji: "🎨", labelKey: "artistNav.menu.portfolio", route: "/(artist)/portfolio" },
  { emoji: "✈️", labelKey: "artistNav.menu.trips",     route: "/(artist)/trips"     },
  { emoji: "🏆", labelKey: "artistNav.menu.badges",    route: "/(artist)/badges"    },
  { emoji: "⚙️", labelKey: "artistNav.menu.settings",  route: "/(artist)/settings"  },
];

export default function MoreScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {/* Profile summary */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 28 }}>
          <Avatar uri={artist?.avatarUrl} name={artist?.displayName ?? "A"} size="lg" />
          <View>
            <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>
              {artist?.displayName}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 13 }}>
              {t("artistNav.level", { level: artist?.gamification.level })} · {artist?.baseCity}
            </Text>
          </View>
        </View>

        {/* Menu items */}
        {ITEMS.map((item) => (
          <TouchableOpacity accessibilityRole="button"
            key={item.route}
            onPress={() => router.push(item.route as any)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 16,
              backgroundColor: "#1C1A18",
              borderRadius: 14,
              padding: 16,
              marginBottom: 10,
              borderWidth: 1,
              borderColor: "#34302B",
            }}
          >
            <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "600", flex: 1 }}>
              {t(item.labelKey)}
            </Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
