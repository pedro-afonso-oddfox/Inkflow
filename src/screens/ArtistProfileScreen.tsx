/**
 * PUBLIC ARTIST PROFILE PAGE
 *
 * 📚 LESSON: Dynamic routes in Expo Router.
 * The file is named [artistId].tsx — the brackets make it dynamic.
 * When you navigate to /explore/abc123, artistId = "abc123".
 * We get that value via `useLocalSearchParams()`.
 *
 * This screen uses a tab pattern INSIDE the profile page
 * (Portfolio, Slots, Trips, Reviews) — implemented with a manual state
 * switch, not nested navigation, to keep the parallax header effect.
 */

import React, { useState, memo, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  FlatList,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, Badge, Button, Skeleton } from "@components/ui";
import { SlotCard } from "@components/artist/SlotCard";
import { TripCard } from "@components/artist/TripCard";
import { useArtistProfile } from "@hooks/useArtistProfile";
import { useArtistSlots } from "@hooks/useSlots";
import { useArtistPortfolio } from "@hooks/usePortfolio";
import { useQuery } from "@tanstack/react-query";
import {
  getArtistTrips,
  getArtistReviews,
  getOrCreateConversation,
} from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { SlotStatus } from "@/types/models";
import { LEVEL_TITLES } from "@utils/constants";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { format } from "date-fns";
import { PortfolioPost } from "@/types/models";
import { PortfolioPostModal } from "@components/portfolio/PortfolioPostModal";
import { formatMoney } from "@utils/money";
import Feather from "@expo/vector-icons/Feather";
import { fonts } from "@theme";
import { getHealedProofs } from "@services/firebase/healing";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CONTENT_WIDTH = Math.min(SCREEN_WIDTH, 600);
/** Portfolio is printed as a flash sheet: 3 columns inside a 16px paper margin and a 2px ink border. */
const THUMB_SIZE = (CONTENT_WIDTH - 32 - 4) / 3;
const PAPER = "#EDE6DA";
const INK = "#121110";

type TabKey = "portfolio" | "proofs" | "slots" | "trips" | "reviews";

// ─── Portfolio thumbnail with shimmer while loading ───────────────────────────

const PortfolioThumb = memo(function PortfolioThumb({
  uri,
  isVideo,
  likeCount = 0,
}: {
  uri: string;
  isVideo: boolean;
  likeCount?: number;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <View style={{ width: THUMB_SIZE, height: THUMB_SIZE, padding: 6 }}>
      {/* Skeleton shown until image fires onLoad */}
      {!loaded && (
        <View style={{ position: "absolute", inset: 6, backgroundColor: "#D6CCBC" }}>
          <Skeleton width="100%" height={THUMB_SIZE - 12} borderRadius={0} />
        </View>
      )}
      <Image
        source={{ uri }}
        style={{ width: "100%", height: "100%", backgroundColor: "#D6CCBC" }}
        contentFit="cover"
        onLoad={() => setLoaded(true)}
      />
      {isVideo && (
        <View style={{ position: "absolute", top: 12, right: 12, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(18,17,16,0.7)", alignItems: "center", justifyContent: "center" }}>
          <Feather name="play" size={11} color={PAPER} />
        </View>
      )}
      {likeCount > 0 && (
        <View style={{ position: "absolute", bottom: 10, right: 10, flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(18,17,16,0.7)", borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 }}>
          <Feather name="heart" size={10} color={PAPER} />
          <Text style={{ color: PAPER, fontSize: 10 }}>{likeCount}</Text>
        </View>
      )}
    </View>
  );
});

function StarRating({ rating }: { rating: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Feather key={s} name="star" size={13} color={s <= rating ? "#F2CF7A" : "#4A453E"} />
      ))}
    </View>
  );
}

export default function ArtistProfileScreen() {
  const { t } = useTranslation();
  const { artistId } = useLocalSearchParams<{ artistId: string }>();
  const { isAuthenticated } = useAuthStore();
  const client = useAuthStore(selectClientProfile);
  const [activeTab, setActiveTab] = useState<TabKey>("portfolio");
  const [messaging, setMessaging] = useState(false);
  const [selectedPost, setSelectedPost] = useState<PortfolioPost | null>(null);
  const openPost = useCallback((post: PortfolioPost) => setSelectedPost(post), []);
  const closePost = useCallback(() => setSelectedPost(null), []);

  const { data: artist, isLoading: artistLoading } = useArtistProfile(artistId);
  const { data: slots } = useArtistSlots(artistId, SlotStatus.AVAILABLE);
  const { data: portfolioPages } = useArtistPortfolio(artistId);
  const portfolio = portfolioPages?.pages.flatMap((p) => p.data);
  const { data: tripsPage } = useQuery({
    queryKey: queryKeys.artistTrips(artistId ?? ""),
    queryFn: () => getArtistTrips(artistId!),
    enabled: !!artistId,
  });
  const trips = tripsPage?.data;
  const { data: reviews } = useQuery({
    queryKey: ["reviews", artistId],
    queryFn: () => getArtistReviews(artistId!),
    enabled: !!artistId,
  });

  const { data: proofs } = useQuery({
    queryKey: ["healedProofs", artistId],
    queryFn: () => getHealedProofs(artistId!),
    enabled: !!artistId,
  });

  if (artistLoading || !artist) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
        <View style={{ padding: 16 }}>
          <Skeleton height={220} borderRadius={0} style={{ marginBottom: 16 }} />
          <Skeleton height={24} width="60%" style={{ marginBottom: 8 }} />
          <Skeleton height={14} width="40%" />
        </View>
      </SafeAreaView>
    );
  }

  const levelTitle = t(`artistProfile.levels.${artist.gamification.level}`, {
    defaultValue: LEVEL_TITLES[artist.gamification.level] ?? t("artistProfile.artistFallback"),
  });
  const reviewCount = artist.stats.reviewCount ?? 0;
  const avgRating = artist.stats.averageRating;

  const TABS: { key: TabKey; label: string; count: number }[] = [
    { key: "portfolio", label: t("artistSheet.sheet"), count: portfolio?.length ?? 0 },
    { key: "proofs", label: t("artistSheet.proofs"), count: proofs?.length ?? 0 },
    { key: "slots", label: t("artistProfile.tabs.slots"), count: slots?.length ?? 0 },
    { key: "trips", label: t("artistProfile.tabs.trips"), count: trips?.length ?? 0 },
    { key: "reviews", label: t("artistProfile.tabs.reviews"), count: reviewCount },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["top"]}>
      <ScrollView>
        {/* Back button */}
        <TouchableOpacity accessibilityRole="button"
          onPress={() => router.back()}
          accessibilityLabel={t("common.back")}
          style={{
            position: "absolute",
            top: 16,
            left: 16,
            zIndex: 10,
            backgroundColor: "rgba(0,0,0,0.6)",
            borderRadius: 20,
            padding: 8,
          }}
        >
          <Text style={{ color: "#EDE6DA", fontSize: 16 }}>←</Text>
        </TouchableOpacity>

        {/* Shop window: the work behind the glass, the name on a painted sign */}
        <View style={{ height: 260, backgroundColor: "#1C1A18" }}>
          {(artist.coverImageUrl || artist.portfolioImageUrls[0]) ? (
            <Image
              source={{ uri: artist.coverImageUrl ?? artist.portfolioImageUrls[0] }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
            />
          ) : null}
        </View>

        <View style={{ marginTop: -64, marginHorizontal: 16, backgroundColor: PAPER, borderRadius: 4, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, flexDirection: "row", alignItems: "center", gap: 12, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
          <View style={{ flex: 1 }}>
            <Text
              accessibilityRole="header"
              numberOfLines={2}
              adjustsFontSizeToFit
              style={{ fontFamily: fonts.display, fontSize: 42, lineHeight: 42, color: INK, textTransform: "uppercase" }}
            >
              {artist.displayName}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
              <Text style={{ color: "#5E574E", fontSize: 13, fontWeight: "600" }}>
                {t("artistSheet.studioIn", { city: artist.baseCity })}
              </Text>
              {artist.isVerified && <Feather name="check-circle" size={14} color="#2E7D52" />}
            </View>
          </View>
          <Avatar uri={artist.avatarUrl} name={artist.displayName} size="lg" />
        </View>

        {/* Artist info section */}
        <View style={{ padding: 16 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 14 }}>
            {avgRating !== null && reviewCount > 0 && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Feather name="star" size={14} color="#F2CF7A" />
                <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "700" }}>{avgRating.toFixed(1)}</Text>
                <Text style={{ color: "#8A8378", fontSize: 13 }}>· {t("artistProfile.reviewCount", { count: reviewCount })}</Text>
              </View>
            )}
            <View style={{ backgroundColor: "#3A1D17", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: "#F2A595", fontSize: 12, fontWeight: "700" }}>
                {t("artistProfile.level", { level: artist.gamification.level })} · {levelTitle}
              </Text>
            </View>
            {artist.isAcceptingRequests && (
              <Badge label={t("artistProfile.openForBookings")} variant="success" size="sm" dot />
            )}
          </View>

          {/* Bio */}
          {artist.bio ? (
            <Text style={{ color: "#A39C90", fontSize: 14, lineHeight: 22, marginBottom: 16 }}>
              {artist.bio}
            </Text>
          ) : null}

          {/* Style tags */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
            {artist.styles.map((style) => (
              <View key={style} style={{ borderWidth: 1, borderColor: "#5E574E", borderRadius: 3, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ fontFamily: fonts.displayBold, fontSize: 15, color: PAPER, textTransform: "uppercase", letterSpacing: 0.5 }}>
                  {t(`styleNames.${style}`, { defaultValue: style })}
                </Text>
              </View>
            ))}
          </View>

          {/* Price range */}
          {artist.priceRangeMin > 0 && (
            <Text style={{ color: "#A39C90", fontSize: 13, marginBottom: 16 }}>
              {t("artistProfile.priceFrom", { amount: formatMoney(artist.priceRangeMin, artist.currency) })}
            </Text>
          )}

          {/* CTA */}
          <View style={{ flexDirection: "row", gap: 10 }}>
            {client && (
              <TouchableOpacity accessibilityRole="button"
                disabled={messaging}
                onPress={async () => {
                  if (!artist) return;
                  setMessaging(true);
                  try {
                    const conversationId = await getOrCreateConversation(
                      artist.id,
                      client.id,
                      artist.displayName,
                      client.displayName,
                      artist.avatarUrl ?? null,
                      client.avatarUrl ?? null
                    );
                    router.push(`/(client)/messages/${conversationId}` as any);
                  } finally {
                    setMessaging(false);
                  }
                }}
                style={{
                  flex: 1, borderRadius: 12, paddingVertical: 14,
                  alignItems: "center", justifyContent: "center",
                  borderWidth: 1.5, borderColor: "#E8553F",
                  opacity: messaging ? 0.5 : 1,
                }}
              >
                <Text style={{ color: "#F07A66", fontSize: 15, fontWeight: "700" }}>
                  {messaging ? "…" : t("artistProfile.message")}
                </Text>
              </TouchableOpacity>
            )}
            <View style={{ flex: 1 }}>
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onPress={() => {
                  if (!isAuthenticated) {
                    router.push("/(auth)/welcome");
                  } else {
                    router.push(`/(public)/request/${artistId}`);
                  }
                }}
              >
                {t("artistProfile.book")}
              </Button>
            </View>
          </View>
        </View>

        {/* Stats bar */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: "#1C1A18",
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: "#34302B",
          }}
        >
          {[
            { label: t("artistProfile.stats.tattoos"), value: artist.stats.completedAppointments },
            { label: t("artistSheet.healedCount"), value: proofs?.length ?? 0 },
            { label: t("artistProfile.stats.rating"), value: avgRating !== null ? avgRating.toFixed(1) : "—" },
          ].map((stat, i) => (
            <View
              key={stat.label}
              style={{
                flex: 1,
                alignItems: "center",
                paddingVertical: 14,
                borderLeftWidth: i > 0 ? 1 : 0,
                borderColor: "#34302B",
              }}
            >
              <Text style={{ color: "#EDE6DA", fontFamily: fonts.display, fontSize: 26 }}>
                {stat.value}
              </Text>
              <Text style={{ color: "#A39C90", fontSize: 11 }}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ borderBottomWidth: 1, borderColor: "#34302B", flexGrow: 0 }}
          contentContainerStyle={{ flexDirection: "row", alignItems: "center" }}
        >
          {TABS.map((tab) => (
            <TouchableOpacity accessibilityRole="button"
              key={tab.key}
              testID={`tab-${tab.key}`}
              onPress={() => setActiveTab(tab.key)}
              style={{
                paddingVertical: 14,
                paddingHorizontal: 16,
                alignItems: "center",
                borderBottomWidth: 2,
                borderBottomColor: activeTab === tab.key ? "#E8553F" : "transparent",
              }}
            >
              <Text
                style={{
                  color: activeTab === tab.key ? "#F07A66" : "#A39C90",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {tab.label} {tab.count > 0 ? `(${tab.count})` : ""}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Tab content */}
        <View style={{ minHeight: 300 }}>
          {/* Portfolio grid */}
          {activeTab === "portfolio" && (
            portfolio?.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center" }}>
                <Feather name="image" size={30} color="#5E574E" style={{ marginBottom: 8 }} />
                <Text style={{ color: "#A39C90", textAlign: "center" }}>{t("artistProfile.emptyPortfolio")}</Text>
              </View>
            ) : (
              <View style={{ backgroundColor: PAPER, padding: 16 }}>
               <View style={{ flexDirection: "row", flexWrap: "wrap", borderWidth: 2, borderColor: INK }}>
                {portfolio?.map((post, i) => (
                  <TouchableOpacity accessibilityRole="imagebutton"
                    accessibilityLabel={post.caption || t("a11y.portfolioPost", { n: i + 1 })}
                    key={post.id}
                    activeOpacity={0.8}
                    onPress={() => openPost(post)}
                    style={{ borderRightWidth: i % 3 < 2 ? 1 : 0, borderBottomWidth: 1, borderColor: INK }}
                  >
                    <PortfolioThumb
                      uri={post.thumbnailUrl || post.mediaUrl}
                      isVideo={post.mediaType === "video"}
                      likeCount={post.likeCount}
                    />
                  </TouchableOpacity>
                ))}
               </View>
              </View>
            )
          )}

          {/* Healed proofs */}
          {activeTab === "proofs" && (
            <View style={{ padding: 16, gap: 14 }}>
              <View>
                <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 28, color: PAPER, textTransform: "uppercase" }}>{t("artistSheet.proofsTitle")}</Text>
                <Text style={{ color: "#A39C90", fontSize: 13, lineHeight: 19 }}>{t("artistSheet.proofsSub")}</Text>
              </View>
              {!proofs?.length ? (
                <View style={{ alignItems: "center", paddingVertical: 32, gap: 8 }}>
                  <Feather name="sun" size={30} color="#5E574E" />
                  <Text style={{ color: "#A39C90", textAlign: "center", lineHeight: 20 }}>{t("artistSheet.proofsEmpty")}</Text>
                </View>
              ) : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {proofs.map((p) => (
                    <View key={p.id} style={{ width: (CONTENT_WIDTH - 42) / 2 }}>
                      <Image accessible accessibilityRole="image" accessibilityLabel={t("a11y.healingPhoto", { day: p.day })} source={{ uri: p.photoUrl }} style={{ width: "100%", aspectRatio: 4 / 5, borderRadius: 6, backgroundColor: "#26231F" }} contentFit="cover" />
                      <View style={{ position: "absolute", top: 8, left: 8, backgroundColor: PAPER, borderRadius: 3, paddingHorizontal: 6, paddingVertical: 1 }}>
                        <Text style={{ fontFamily: fonts.display, fontSize: 16, color: INK, textTransform: "uppercase" }}>{t("artistSheet.day", { day: p.day })}</Text>
                      </View>
                      {(p.tattooDescription || p.bodyPlacement) ? (
                        <Text numberOfLines={1} style={{ color: "#A39C90", fontSize: 12, marginTop: 6 }}>
                          {[p.tattooDescription, p.bodyPlacement].filter(Boolean).join(" · ")}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Slots */}
          {activeTab === "slots" && (
            <View style={{ padding: 16 }}>
              {slots?.length === 0 ? (
                <View style={{ alignItems: "center", paddingVertical: 40 }}>
                  <Feather name="calendar" size={30} color="#5E574E" style={{ marginBottom: 8 }} />
                  <Text style={{ color: "#A39C90", textAlign: "center" }}>{t("artistProfile.emptySlots")}</Text>
                </View>
              ) : (
                slots?.map((slot) => (
                  <SlotCard
                    key={slot.id}
                    testID={slot.status === "available" ? "slot-book-card" : undefined}
                    slot={slot}
                    showLocation
                    onPress={() => router.push({
                      pathname: "/(public)/request/[artistId]",
                      params: { artistId, slotId: slot.id },
                    })}
                  />
                ))
              )}
            </View>
          )}

          {/* Trips */}
          {activeTab === "trips" && (
            <View style={{ padding: 16 }}>
              {trips?.length === 0 ? (
                <View style={{ alignItems: "center", paddingVertical: 40 }}>
                  <Feather name="send" size={30} color="#5E574E" style={{ marginBottom: 8 }} />
                  <Text style={{ color: "#A39C90", textAlign: "center" }}>{t("artistProfile.emptyTrips")}</Text>
                </View>
              ) : (
                trips?.map((trip) => <TripCard key={trip.id} trip={trip} />)
              )}
            </View>
          )}

          {/* Reviews */}
          {activeTab === "reviews" && (
            <View style={{ padding: 16 }}>
              {/* Average rating summary */}
              {avgRating !== null && reviewCount > 0 && (
                <View style={{
                  backgroundColor: "#1C1A18",
                  borderRadius: 14,
                  padding: 16,
                  alignItems: "center",
                  marginBottom: 16,
                  borderWidth: 1,
                  borderColor: "#34302B",
                }}>
                  <Text style={{ color: "#EDE6DA", fontSize: 52, fontFamily: fonts.display }}>
                    {avgRating.toFixed(1)}
                  </Text>
                  <StarRating rating={Math.round(avgRating)} />
                  <Text style={{ color: "#A39C90", fontSize: 13, marginTop: 6 }}>
                    {t("artistProfile.basedOn", { count: reviewCount })}
                  </Text>
                </View>
              )}

              {/* Review list */}
              {reviews?.length === 0 ? (
                <View style={{ alignItems: "center", paddingVertical: 40 }}>
                  <Feather name="star" size={30} color="#5E574E" style={{ marginBottom: 8 }} />
                  <Text style={{ color: "#A39C90", textAlign: "center" }}>{t("artistProfile.emptyReviews")}</Text>
                  <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 4, textAlign: "center" }}>
                    {t("artistProfile.emptyReviewsSub")}
                  </Text>
                </View>
              ) : (
                reviews?.map((review) => (
                  <View
                    key={review.id}
                    style={{
                      backgroundColor: "#1C1A18",
                      borderRadius: 14,
                      padding: 16,
                      marginBottom: 12,
                      borderWidth: 1,
                      borderColor: "#34302B",
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }}>
                      <Avatar uri={review.clientAvatarUrl} name={review.clientName} size="sm" />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "700" }}>
                          {review.clientName}
                        </Text>
                        <Text style={{ color: "#8A8378", fontSize: 11 }}>
                          {format(review.createdAt, "MMMM yyyy", { locale: dateLocale() })}
                        </Text>
                      </View>
                      <StarRating rating={review.rating} />
                    </View>
                    {review.comment ? (
                      <Text style={{ color: "#A39C90", fontSize: 13, lineHeight: 20 }}>
                        {review.comment}
                      </Text>
                    ) : null}
                    {review.bodyPlacement && (
                      <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 6 }}>
                        {review.bodyPlacement}
                      </Text>
                    )}
                  </View>
                ))
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <PortfolioPostModal
        post={selectedPost}
        artistId={artistId}
        visible={!!selectedPost}
        onClose={closePost}
      />
    </SafeAreaView>
  );
}
