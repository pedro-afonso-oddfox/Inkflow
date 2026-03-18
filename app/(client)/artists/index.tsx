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
import { router } from "expo-router";
import { ArtistCard } from "@components/artist/ArtistCard";
import { ArtistCardSkeleton } from "@components/ui/Skeleton";
import { EmptyState, Avatar } from "@components/ui";
import { useExploreArtists, useArtistProfile } from "@hooks/useArtistProfile";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { TattooStyle } from "@/types/models";
import { TATTOO_STYLE_LABELS } from "@utils/constants";

// Fetch a single connected artist for the "My Artists" row
function ConnectedArtistChip({ artistId }: { artistId: string }) {
  const { data: artist } = useArtistProfile(artistId);
  if (!artist) return null;
  return (
    <TouchableOpacity
      onPress={() => router.push(`/(client)/artists/${artistId}` as any)}
      style={{
        alignItems: "center",
        marginRight: 16,
        width: 72,
      }}
    >
      <Avatar uri={artist.avatarUrl} name={artist.displayName} size="lg" />
      <Text
        style={{ color: "#FAFAFA", fontSize: 11, marginTop: 6, textAlign: "center" }}
        numberOfLines={2}
      >
        {artist.displayName}
      </Text>
    </TouchableOpacity>
  );
}

export default function ClientBrowseArtistsScreen() {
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
    { label: "All", value: undefined },
    ...Object.values(TattooStyle).map((s) => ({
      label: TATTOO_STYLE_LABELS[s],
      value: s,
    })),
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["top"]}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#9333ea" />
        }
        ListHeaderComponent={
          <View>
            {/* Header */}
            <View style={{ padding: 16, paddingBottom: 12 }}>
              <Text style={{ color: "#FAFAFA", fontSize: 22, fontWeight: "800", marginBottom: 2 }}>
                Find Artists
              </Text>
              <Text style={{ color: "#A3A3A3", fontSize: 13 }}>
                Discover and book amazing talent
              </Text>
            </View>

            {/* My Artists (previously booked) */}
            {connectedIds.length > 0 && (
              <View style={{ marginBottom: 20 }}>
                <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, paddingHorizontal: 16, marginBottom: 12 }}>
                  My Artists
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
              <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1A1A1A", borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: "#2E2E2E" }}>
                <Text style={{ marginRight: 8 }}>🔍</Text>
                <TextInput
                  placeholder="Search artists or cities..."
                  placeholderTextColor="#525252"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={{ flex: 1, color: "#FAFAFA", fontSize: 15, paddingVertical: 12 }}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Text style={{ color: "#525252", fontSize: 18, paddingLeft: 8 }}>×</Text>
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
                  <TouchableOpacity
                    key={opt.label}
                    onPress={() => setSelectedStyle(opt.value as TattooStyle | undefined)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 7,
                      borderRadius: 20,
                      borderWidth: 1.5,
                      borderColor: isSelected ? "#9333ea" : "#2E2E2E",
                      backgroundColor: isSelected ? "#2e1065" : "transparent",
                    }}
                  >
                    <Text style={{ color: isSelected ? "#c084fc" : "#A3A3A3", fontSize: 13, fontWeight: "600" }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Results label */}
            <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, paddingHorizontal: 16, marginBottom: 12 }}>
              {selectedStyle ? `${TATTOO_STYLE_LABELS[selectedStyle]} Artists` : "All Artists"}{" "}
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
              title="No artists found"
              subtitle="Try a different style or city"
              actionLabel="Clear filters"
              onAction={() => { setSelectedStyle(undefined); setSearchQuery(""); }}
            />
          )
        }
        renderItem={({ item }) => <ArtistCard artist={item} />}
      />
    </SafeAreaView>
  );
}
