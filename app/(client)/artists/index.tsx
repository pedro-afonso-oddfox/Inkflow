/**
 * CLIENT — BROWSE ARTISTS SCREEN
 *
 * 📚 LESSON: Personalization in action.
 * Because the client has `preferredStyles` in their profile, we can
 * pre-select the style filter that matches their taste. This is a simple
 * form of personalization — in production you'd use a recommendation model.
 *
 * The "My Artists" section shows artists the client has already booked
 * (derived from `connectedArtistIds` on the client profile). Returning
 * to a familiar artist is a common booking pattern in tattoo culture.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Feather from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { ArtistCard } from "@components/artist/ArtistCard";
import { ArtistCardSkeleton } from "@components/ui/Skeleton";
import { EmptyState, Avatar } from "@components/ui";
import { useExploreArtists, useArtistProfile } from "@hooks/useArtistProfile";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { TattooStyle } from "@/types/models";

// Fetch a single connected artist for the "My Artists" row
function ConnectedArtistChip({ artistId }: { artistId: string }) {
  const { data: artist } = useArtistProfile(artistId);
  if (!artist) return null;
  return (
    <TouchableOpacity accessibilityRole="button"
      onPress={() => router.push(`/(client)/artists/${artistId}` as any)}
      style={{
        alignItems: "center",
        marginRight: 16,
        width: 72,
      }}
    >
      <Avatar uri={artist.avatarUrl} name={artist.displayName} size="lg" />
      <Text
        style={{ color: "#EDE6DA", fontSize: 11, marginTop: 6, textAlign: "center" }}
        numberOfLines={2}
      >
        {artist.displayName}
      </Text>
    </TouchableOpacity>
  );
}

export default function ClientBrowseArtistsScreen() {
  const { t } = useTranslation();
  const client = useAuthStore(selectClientProfile);

  // Pre-select the client's first preferred style as default filter
  const [selectedStyle, setSelectedStyle] = useState<TattooStyle | undefined>(
    client?.preferredStyles?.[0]
  );
  const [searchQuery, setSearchQuery] = useState("");

  const { data, isLoading, refetch, isRefetching } = useExploreArtists(
    selectedStyle ? { style: selectedStyle } : undefined
  );

  const artists = data?.pages.flatMap((p) => p.data) ?? [];

  const filtered = artists.filter((a) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.displayName.toLowerCase().includes(q) ||
      a.baseCity.toLowerCase().includes(q)
    );
  });

  const connectedIds = client?.connectedArtistIds ?? [];

  const STYLE_OPTIONS = [
    { label: t("clientArtists.all"), value: undefined },
    ...Object.values(TattooStyle).map((s) => ({
      label: t(`styleNames.${s}`),
      value: s,
    })),
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["top"]}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F07A66" />
        }
        ListHeaderComponent={
          <View>
            {/* Header */}
            <View style={{ padding: 16, paddingBottom: 12 }}>
              <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 2 }}>
                {t("clientArtists.title")}
              </Text>
              <Text style={{ color: "#A39C90", fontSize: 13 }}>
                {t("clientArtists.subtitle")}
              </Text>
            </View>

            {/* Body map entry (concept A) */}
            <TouchableOpacity
              onPress={() => router.push("/(client)/body" as any)}
              accessibilityRole="button"
              style={{ marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 12, backgroundColor: "#2A2725", borderWidth: 1, borderColor: "#3A3734", flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Feather name="crosshair" size={22} color="#F4F1EA" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>{t("bodyMap.openMap")}</Text>
                <Text style={{ color: "#8A8378", fontSize: 12 }}>{t("bodyMap.openMapSub")}</Text>
              </View>
              <Feather name="chevron-right" size={20} color="#8A8378" />
            </TouchableOpacity>

            {/* Arrivals board entry (guest spots coming to town) */}
            <TouchableOpacity
              onPress={() => router.push("/(client)/arrivals" as any)}
              accessibilityRole="button"
              style={{ marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 12, backgroundColor: "#0B0A09", borderWidth: 1, borderColor: "#26231F", flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Feather name="navigation" size={22} color="#F2CF7A" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>{t("arrivals.openBoard")}</Text>
                <Text style={{ color: "#8A8378", fontSize: 12 }}>{t("arrivals.openBoardSub")}</Text>
              </View>
              <Feather name="chevron-right" size={20} color="#8A8378" />
            </TouchableOpacity>

            {/* Map entry (artists, guest spots and studios on a map) */}
            <TouchableOpacity
              onPress={() => router.push("/(client)/map" as any)}
              accessibilityRole="button"
              style={{ marginHorizontal: 16, marginBottom: 20, padding: 14, borderRadius: 12, backgroundColor: "#1C1A18", borderWidth: 1, borderColor: "#34302B", flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Feather name="map" size={22} color="#F07A66" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>{t("clientArtists.openMap")}</Text>
                <Text style={{ color: "#8A8378", fontSize: 12 }}>{t("clientArtists.openMapSub")}</Text>
              </View>
              <Feather name="chevron-right" size={20} color="#8A8378" />
            </TouchableOpacity>

            {/* My Artists (previously booked) */}
            {connectedIds.length > 0 && (
              <View style={{ marginBottom: 20 }}>
                <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, paddingHorizontal: 16, marginBottom: 12 }}>
                  {t("clientArtists.myArtists")}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ flexGrow: 0 }}
                  contentContainerStyle={{ paddingHorizontal: 16, alignItems: "center" }}
                >
                  {connectedIds.map((id) => (
                    <ConnectedArtistChip key={id} artistId={id} />
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Search */}
            <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1C1A18", borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: "#34302B" }}>
                <Text style={{ marginRight: 8 }}>🔍</Text>
                <TextInput accessibilityLabel={t("clientArtists.searchPlaceholder")}
                  placeholder={t("clientArtists.searchPlaceholder")}
                  placeholderTextColor="#8A8378"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={{ flex: 1, color: "#EDE6DA", fontSize: 15, paddingVertical: 12 }}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("a11y.clearSearch")} hitSlop={12} onPress={() => setSearchQuery("")}>
                    <Text style={{ color: "#8A8378", fontSize: 18, paddingLeft: 8 }}>×</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Style filter */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 12, alignItems: "center" }}
            >
              {STYLE_OPTIONS.map((opt) => {
                const isSelected = selectedStyle === opt.value;
                return (
                  <TouchableOpacity accessibilityRole="button"
                    key={opt.label}
                    onPress={() => setSelectedStyle(opt.value as TattooStyle | undefined)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 7,
                      borderRadius: 20,
                      borderWidth: 1.5,
                      borderColor: isSelected ? "#E8553F" : "#34302B",
                      backgroundColor: isSelected ? "#3A1D17" : "transparent",
                    }}
                  >
                    <Text style={{ color: isSelected ? "#F2A595" : "#A39C90", fontSize: 13, fontWeight: "600" }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Results label */}
            <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, paddingHorizontal: 16, marginBottom: 12 }}>
              {selectedStyle
                ? t("clientArtists.styleArtists", { style: t(`styleNames.${selectedStyle}`) })
                : t("clientArtists.allArtists")}{" "}
              {filtered ? `· ${filtered.length}` : ""}
            </Text>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={{ paddingHorizontal: 16 }}>
              {[1, 2, 3].map((i) => <ArtistCardSkeleton key={i} />)}
            </View>
          ) : (
            <EmptyState
              emoji="🎨"
              title={t("clientArtists.emptyTitle")}
              subtitle={t("clientArtists.emptySubtitle")}
              actionLabel={t("clientArtists.clearFilters")}
              onAction={() => { setSelectedStyle(undefined); setSearchQuery(""); }}
            />
          )
        }
        renderItem={({ item }) => <ArtistCard artist={item} />}
      />
    </SafeAreaView>
  );
}
