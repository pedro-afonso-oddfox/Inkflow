/**
 * ARTIST CARD COMPONENT
 *
 * 📚 LESSON: This is the card shown in the public explore feed.
 * It receives an artist's PUBLIC data and displays it attractively.
 *
 * Notice we use the `ArtistProfile` type — TypeScript ensures we
 * pass ALL required fields and prevents accessing fields that don't exist.
 */

import React, { memo } from "react";
import { View, Text, TouchableOpacity, Dimensions } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Avatar, Badge } from "@components/ui";
import { ArtistProfile, TattooStyle } from "@/types/models";
import { useTranslation } from "react-i18next";
import { LEVEL_TITLES } from "@utils/constants";
import { useAuthStore } from "@stores/authStore";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2; // 2 columns with 16px padding and gap

interface ArtistCardProps {
  artist: ArtistProfile;
  fullWidth?: boolean;
}

// Stable selector — avoids re-subscribing on every parent render
const selectIsClient = (s: ReturnType<typeof useAuthStore.getState>) => s.isClient;

function ArtistCardComponent({ artist, fullWidth = false }: ArtistCardProps) {
  const { t } = useTranslation();
  const cardWidth = fullWidth ? SCREEN_WIDTH - 32 : CARD_WIDTH;
  const levelTitle = LEVEL_TITLES[artist.gamification.level] ?? "Artist";
  const isClient = useAuthStore(selectIsClient);

  const handlePress = () => {
    if (isClient) {
      router.push(`/(client)/artists/${artist.id}` as any);
    } else {
      router.push(`/(public)/explore/${artist.id}` as any);
    }
  };

  return (
    <TouchableOpacity accessibilityRole="button"
      activeOpacity={0.85}
      onPress={handlePress}
      style={{
        width: cardWidth,
        backgroundColor: "#1C1A18",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#34302B",
        overflow: "hidden",
        marginBottom: 12,
      }}
    >
      {/* Cover image */}
      <View style={{ height: fullWidth ? 220 : 160, backgroundColor: "#26231F" }}>
        {artist.coverImageUrl ? (
          <Image
            source={{ uri: artist.coverImageUrl }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
        ) : artist.portfolioImageUrls[0] ? (
          <Image
            source={{ uri: artist.portfolioImageUrls[0] }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
        ) : (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#1C1A18",
            }}
          >
            <Text style={{ fontSize: 40 }}>🖋️</Text>
          </View>
        )}

        {/* Gradient-like overlay at bottom — fade using opacity layer */}
        <View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 60,
            backgroundColor: "#1C1A18",
            opacity: 0.5,
          }}
        />
      </View>

      {/* Content */}
      <View style={{ padding: 12 }}>
        {/* Avatar + name row */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginBottom: 8,
            gap: 10,
          }}
        >
          <Avatar uri={artist.avatarUrl} name={artist.displayName} size="sm" />
          <View style={{ flex: 1 }}>
            <Text
              style={{
                color: "#EDE6DA",
                fontSize: fullWidth ? 16 : 14,
                fontWeight: "700",
              }}
              numberOfLines={1}
            >
              {artist.displayName}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 11 }} numberOfLines={1}>
              {artist.baseCity}, {artist.baseCountry}
            </Text>
          </View>
          {/* Level badge */}
          <View
            style={{
              backgroundColor: "#3A1D17",
              borderRadius: 6,
              paddingHorizontal: 6,
              paddingVertical: 2,
            }}
          >
            <Text style={{ color: "#F2A595", fontSize: 10, fontWeight: "700" }}>
              {t("artistCard.level", { level: artist.gamification.level })}
            </Text>
          </View>
        </View>

        {/* Style tags */}
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}
        >
          {artist.styles.slice(0, fullWidth ? 4 : 2).map((style) => (
            <Badge
              key={style}
              label={t(`styleNames.${style}`, { defaultValue: style })}
              variant="purple"
              size="sm"
            />
          ))}
          {artist.styles.length > (fullWidth ? 4 : 2) && (
            <Badge
              label={`+${artist.styles.length - (fullWidth ? 4 : 2)}`}
              variant="neutral"
              size="sm"
            />
          )}
        </View>

        {/* Availability indicator */}
        {artist.isAcceptingRequests && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 8,
              gap: 4,
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: "#10b981",
              }}
            />
            <Text style={{ color: "#10b981", fontSize: 11, fontWeight: "600" }}>
              {t("artistCard.accepting")}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// memo: skip re-render if the artist object reference and fullWidth flag haven't changed.
// In a FlatList with 100+ cards, a parent state update (channel filter, search) would
// otherwise re-render every visible card — ~60+ re-renders per keystroke.
export const ArtistCard = memo(ArtistCardComponent);
