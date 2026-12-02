import React, { useState } from "react";
import { View, Text, TextInput, FlatList, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArtistCard } from "@components/artist/ArtistCard";
import { ArtistCardSkeleton } from "@components/ui/Skeleton";
import { useExploreArtists } from "@hooks/useArtistProfile";
import { TattooStyle } from "@/types/models";
import { useTranslation } from "react-i18next";

const POPULAR_STYLES = [
  TattooStyle.BLACKWORK,
  TattooStyle.REALISM,
  TattooStyle.JAPANESE,
  TattooStyle.TRADITIONAL,
  TattooStyle.GEOMETRIC,
  TattooStyle.MINIMALIST,
];

export default function SearchScreen() {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<TattooStyle | undefined>();
  const { data, isLoading } = useExploreArtists(
    selectedStyle ? { style: selectedStyle } : undefined
  );

  const artists = data?.pages.flatMap((p) => p.data) ?? [];

  const filtered = artists.filter((a) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return a.displayName.toLowerCase().includes(q) || a.baseCity.toLowerCase().includes(q);
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <View style={{ padding: 16 }}>
        <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 16 }}>
          {t("search.title")}
        </Text>

        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1C1A18", borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: "#34302B", marginBottom: 20 }}>
          <Text style={{ marginRight: 8 }}>🔍</Text>
          <TextInput accessibilityLabel={t("search.placeholder")}
            testID="search-input"
            placeholder={t("search.placeholder")}
            placeholderTextColor="#8A8378"
            value={query}
            onChangeText={setQuery}
            style={{ flex: 1, color: "#EDE6DA", fontSize: 15, paddingVertical: 12 }}
            autoFocus
          />
        </View>

        {!query && !selectedStyle && (
          <>
            <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
              {t("search.browseByStyle")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
              {POPULAR_STYLES.map((style) => (
                <TouchableOpacity accessibilityRole="button"
                  key={style}
                  onPress={() => setSelectedStyle(style)}
                  style={{ backgroundColor: "#1C1A18", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#34302B", alignItems: "center", minWidth: 90 }}
                >
                  <Text style={{ color: "#EDE6DA", fontSize: 13, fontWeight: "600" }}>
                    {t(`styleNames.${style}`)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </View>

      {isLoading ? (
        <View style={{ paddingHorizontal: 16 }}>
          {[1, 2].map((i) => <ArtistCardSkeleton key={i} />)}
        </View>
      ) : filtered && filtered.length > 0 ? (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
          renderItem={({ item }) => <ArtistCard artist={item} fullWidth />}
        />
      ) : query || selectedStyle ? (
        <View style={{ alignItems: "center", padding: 40 }}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>😔</Text>
          <Text style={{ color: "#A39C90", textAlign: "center" }}>{t("search.empty")}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => { setQuery(""); setSelectedStyle(undefined); }} style={{ marginTop: 12 }}>
            <Text style={{ color: "#F07A66" }}>{t("search.clear")}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
