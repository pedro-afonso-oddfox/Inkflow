/**
 * EXPLORE SCREEN — Public Feed
 *
 * 📚 LESSON: This is a FlatList-based feed.
 * FlatList is React Native's virtualized list — it only renders items that
 * are currently visible on screen, which is critical for performance with
 * long lists. Never use ScrollView + map() for long lists!
 *
 * Filters:
 * - Style chips → server-side via Firestore query
 * - City text input → server-side via Firestore query
 * - "Accepting bookings" toggle → already filtered server-side in getExploreArtists
 * - Name/city search → client-side instant filter
 */

import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArtistCard } from "@components/artist/ArtistCard";
import { ArtistCardSkeleton } from "@components/ui/Skeleton";
import { EmptyState } from "@components/ui";
import { useExploreArtists } from "@hooks/useArtistProfile";
import { TattooStyle } from "@/types/models";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@stores/authStore";
import { fonts } from "@theme";

const STYLE_FILTERS = [
  { labelKey: "explore.allStyles", value: undefined },
  ...Object.values(TattooStyle).map((s) => ({
    labelKey: `styleNames.${s}`,
    value: s,
  })),
];

const POPULAR_CITIES = ["Lisboa", "Porto", "London", "Berlin", "Barcelona", "New York"];

function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export default function ExploreScreen() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthStore();
  const [selectedStyle, setSelectedStyle] = useState<TattooStyle | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [cityFilter, setCityFilter] = useState<string | undefined>(undefined);
  const [cityInput, setCityInput] = useState("");

  const {
    data,
    isLoading,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useExploreArtists(
    selectedStyle || cityFilter
      ? { style: selectedStyle, city: cityFilter }
      : undefined
  );

  const artists = data?.pages.flatMap((p) => p.data) ?? [];

  // Debounce the search so the filter only runs 300ms after the user stops typing,
  // not on every keystroke — avoids filtering 1000+ items per character.
  const debouncedSearch = useDebounce(searchQuery);

  const filtered = artists.filter((a) => {
    if (!debouncedSearch) return true;
    const q = debouncedSearch.toLowerCase();
    return (
      a.displayName.toLowerCase().includes(q) ||
      a.baseCity.toLowerCase().includes(q)
    );
  });

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const applyCity = (city: string) => {
    const trimmed = city.trim();
    setCityFilter(trimmed || undefined);
    setCityInput(trimmed);
  };

  const clearAllFilters = () => {
    setSelectedStyle(undefined);
    setCityFilter(undefined);
    setCityInput("");
    setSearchQuery("");
  };

  const hasActiveFilters = !!selectedStyle || !!cityFilter || !!searchQuery;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      {/* Header */}
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <View>
            <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 34, fontFamily: fonts.display, textTransform: "uppercase", lineHeight: 36 }}>
              Inkflow
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 13 }}>
              {t("explore.tagline")}
            </Text>
          </View>
          {!isAuthenticated && (
            <TouchableOpacity accessibilityRole="button"
              onPress={() => router.push("/(auth)/welcome")}
              style={{
                backgroundColor: "#C8402B",
                borderRadius: 10,
                paddingHorizontal: 14,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: "#EDE6DA", fontSize: 13, fontWeight: "700" }}>
                {t("explore.signIn")}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Search bar */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "#1C1A18",
            borderRadius: 12,
            paddingHorizontal: 14,
            borderWidth: 1,
            borderColor: "#34302B",
            marginBottom: 12,
          }}
        >
          <Text style={{ marginRight: 8 }}>🔍</Text>
          <TextInput accessibilityLabel={t("explore.searchPlaceholder")}
            placeholder={t("explore.searchPlaceholder")}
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

        {/* City filter */}
        <View style={{ marginBottom: 12 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "#1C1A18",
              borderRadius: 12,
              paddingHorizontal: 14,
              borderWidth: 1.5,
              borderColor: cityFilter ? "#E8553F" : "#34302B",
              marginBottom: 8,
            }}
          >
            <Text style={{ marginRight: 8 }}>📍</Text>
            <TextInput accessibilityLabel={t("explore.cityPlaceholder")}
              placeholder={t("explore.cityPlaceholder")}
              placeholderTextColor="#8A8378"
              value={cityInput}
              onChangeText={setCityInput}
              onSubmitEditing={() => applyCity(cityInput)}
              returnKeyType="search"
              style={{ flex: 1, color: "#EDE6DA", fontSize: 15, paddingVertical: 12 }}
            />
            {cityInput.length > 0 && (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("a11y.clearCity")} hitSlop={12} onPress={() => { setCityInput(""); setCityFilter(undefined); }}>
                <Text style={{ color: "#8A8378", fontSize: 18, paddingLeft: 8 }}>×</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Popular city chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
            {POPULAR_CITIES.map((city) => {
              const isSelected = cityFilter === city;
              return (
                <TouchableOpacity accessibilityRole="button"
                  key={city}
                  onPress={() => {
                    if (isSelected) {
                      setCityFilter(undefined);
                      setCityInput("");
                    } else {
                      applyCity(city);
                    }
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 20,
                    borderWidth: 1.5,
                    borderColor: isSelected ? "#E8553F" : "#34302B",
                    backgroundColor: isSelected ? "#3A1D17" : "transparent",
                  }}
                >
                  <Text style={{ color: isSelected ? "#F2A595" : "#A39C90", fontSize: 12, fontWeight: "600" }}>
                    {city}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Style filter chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: 8, alignItems: "center" }}
        >
          {STYLE_FILTERS.map((f) => {
            const isSelected = selectedStyle === f.value;
            return (
              <TouchableOpacity accessibilityRole="button"
                key={f.labelKey}
                onPress={() => setSelectedStyle(f.value as TattooStyle | undefined)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: isSelected ? "#E8553F" : "#34302B",
                  backgroundColor: isSelected ? "#3A1D17" : "transparent",
                }}
              >
                <Text
                  style={{
                    color: isSelected ? "#F2A595" : "#A39C90",
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  {t(f.labelKey)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Active filter summary + clear */}
        {hasActiveFilters && (
          <TouchableOpacity accessibilityRole="button" onPress={clearAllFilters} style={{ marginTop: 10, alignSelf: "flex-start" }}>
            <Text style={{ color: "#F07A66", fontSize: 13, fontWeight: "600" }}>
              {t("explore.clearAllFilters")} ×
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Artist Grid */}
      {isLoading ? (
        <View style={{ paddingHorizontal: 16 }}>
          {[1, 2, 3].map((i) => <ArtistCardSkeleton key={i} />)}
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingBottom: 20 }}
          removeClippedSubviews
          maxToRenderPerBatch={4}
          windowSize={5}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor="#F07A66"
            />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            isFetchingNextPage
              ? <ActivityIndicator color="#E8553F" style={{ marginVertical: 16 }} />
              : null
          }
          ListEmptyComponent={
            <EmptyState
              emoji="🎨"
              title={t("explore.emptyTitle")}
              subtitle={
                cityFilter
                  ? t("explore.emptyCity", { city: cityFilter })
                  : t("explore.emptySubtitle")
              }
              actionLabel={t("explore.clearFilters")}
              onAction={clearAllFilters}
            />
          }
          renderItem={({ item }) => <ArtistCard artist={item} />}
        />
      )}
    </SafeAreaView>
  );
}
