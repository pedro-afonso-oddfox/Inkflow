/**
 * SHARED MAP SCREEN — Artist Locations, Travel & Nearby Shops
 *
 * Three pin types:
 *  🖋️ Purple  — InkFlow artist home studio
 *  ✈️ Amber   — Artist travel trip
 *  🏪 Teal    — Nearby tattoo shop (Google Places)
 *
 * Shops load automatically as you zoom into city level (latitudeDelta < 0.4),
 * with an 800ms debounce after the map stops moving.
 *
 * Filters:
 *  • Style chips (multi-select) — filters artist + trip pins by tattoo style
 *  • City chips (single-select) — derived from loaded artists, tap to focus
 *
 * Dark map theme: reads isDarkMode from uiStore, applies Google Maps dark style.
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Linking,
  Alert,
  ScrollView,
} from "react-native";
import MapView, { Marker, Region, PROVIDER_DEFAULT } from "react-native-maps";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  getExploreArtists,
  getPublicTrips,
  getOrCreateConversation,
} from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { Avatar, Badge } from "@components/ui";
import { ArtistProfile, Trip, TattooStyle } from "@/types/models";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { useUIStore } from "@stores/uiStore";
import { useScreenFocused } from "@hooks/useScreenFocused";
import {
  searchNearbyTattooShops,
  getPlaceDetails,
  PlaceResult,
  PlaceDetails,
} from "@services/googlePlaces";
import { isSafeWebUrl } from "@utils/safeUrl";

// ─── Dark map style ────────────────────────────────────────────────────────────
// Standard Google Maps dark theme tuned for the app's #121110 palette.
// customMapStyle is supported on Android (Google Maps) and silently ignored
// on iOS (Apple Maps, which respects the system dark mode setting).

const DARK_MAP_STYLE = [
  { elementType: "geometry",                  stylers: [{ color: "#1C1A18" }] },
  { elementType: "labels.text.fill",          stylers: [{ color: "#757575" }] },
  { elementType: "labels.text.stroke",        stylers: [{ color: "#121110" }] },
  { featureType: "administrative",            elementType: "geometry",            stylers: [{ color: "#8A8378" }] },
  { featureType: "administrative.country",    elementType: "labels.text.fill",    stylers: [{ color: "#9e9e9e" }] },
  { featureType: "administrative.locality",   elementType: "labels.text.fill",    stylers: [{ color: "#bdbdbd" }] },
  { featureType: "poi",                       stylers: [{ visibility: "off" }] },
  { featureType: "road",                      elementType: "geometry",            stylers: [{ color: "#262626" }] },
  { featureType: "road",                      elementType: "geometry.stroke",     stylers: [{ color: "#121110" }] },
  { featureType: "road",                      elementType: "labels.text.fill",    stylers: [{ color: "#8a8a8a" }] },
  { featureType: "road.highway",              elementType: "geometry",            stylers: [{ color: "#3c3c3c" }] },
  { featureType: "road.highway",              elementType: "geometry.stroke",     stylers: [{ color: "#121110" }] },
  { featureType: "road.local",                elementType: "labels.text.fill",    stylers: [{ color: "#8A8378" }] },
  { featureType: "transit.line",              elementType: "geometry",            stylers: [{ color: "#34302B" }] },
  { featureType: "transit.station",           elementType: "geometry",            stylers: [{ color: "#1C1A18" }] },
  { featureType: "water",                     elementType: "geometry",            stylers: [{ color: "#000000" }] },
  { featureType: "water",                     elementType: "labels.text.fill",    stylers: [{ color: "#3d3d3d" }] },
];

// ─── Style filter labels ───────────────────────────────────────────────────────

// Labels come from the shared styleNames.* translation keys.

// ─── Pin shape ─────────────────────────────────────────────────────────────────

function PinShape({ emoji, color }: { emoji: string; color: string }) {
  return (
    <View style={{ alignItems: "center" }}>
      <View
        style={{
          width: 40, height: 40, borderRadius: 20,
          backgroundColor: color,
          borderWidth: 2.5, borderColor: "#EDE6DA",
          alignItems: "center", justifyContent: "center",
          shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.4, shadowRadius: 4, elevation: 6,
        }}
      >
        <Text style={{ fontSize: 18 }}>{emoji}</Text>
      </View>
      <View style={{
        width: 0, height: 0,
        borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 10,
        borderLeftColor: "transparent", borderRightColor: "transparent",
        borderTopColor: color, marginTop: -1,
      }} />
    </View>
  );
}

// ─── Self-contained marker ─────────────────────────────────────────────────────

interface MarkerPinProps {
  coordinate: { latitude: number; longitude: number };
  emoji: string;
  color: string;
  onPress?: () => void;
}

function MarkerPin({ coordinate, emoji, color, onPress }: MarkerPinProps) {
  const [tracks, setTracks] = useState(true);
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={tracks} onPress={onPress}>
      <View onLayout={() => setTracks(false)}>
        <PinShape emoji={emoji} color={color} />
      </View>
    </Marker>
  );
}

// ─── Filter chip ──────────────────────────────────────────────────────────────

function FilterChip({
  label, active, onPress, accentColor = "#E8553F",
}: { label: string; active: boolean; onPress: () => void; accentColor?: string }) {
  return (
    <TouchableOpacity accessibilityRole="button"
      onPress={onPress}
      style={{
        paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
        backgroundColor: active ? accentColor : "rgba(13,13,13,0.88)",
        borderWidth: 1.5, borderColor: active ? accentColor : "#3a3a3a",
        marginRight: 6,
      }}
    >
      <Text style={{ color: active ? "#EDE6DA" : "#A39C90", fontSize: 12, fontWeight: "600" }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const SEARCH_ZOOM_THRESHOLD = 0.4;
const SEARCH_DEBOUNCE_MS = 800;

const DEFAULT_REGION: Region = {
  latitude: 20, longitude: 0, latitudeDelta: 60, longitudeDelta: 60,
};

type SelectedPin =
  | { kind: "artist"; artist: ArtistProfile }
  | { kind: "trip";   trip: Trip; artistName: string }
  | { kind: "shop";   place: PlaceDetails };

// ─── Component ─────────────────────────────────────────────────────────────────

/**
 * Position for centring the map. A recent fix the phone already has costs
 * nothing; only when there is none do we wake GPS, at city-block accuracy.
 */
async function quickPosition(maxAgeMs = 10 * 60 * 1000) {
  const last = await Location.getLastKnownPositionAsync({ maxAge: maxAgeMs }).catch(() => null);
  return last ?? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
}

export default function MapScreen({ onBack }: { onBack?: () => void } = {}) {
  const focused = useScreenFocused();
  const { t } = useTranslation();
  const mapRef       = useRef<MapView>(null);
  const cardAnim     = useRef(new Animated.Value(0)).current;
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [locationGranted, setLocationGranted] = useState(false);
  const [selected,        setSelected]        = useState<SelectedPin | null>(null);
  const [messagingArtistId, setMessagingArtistId] = useState<string | null>(null);
  const [isZoomedIn,      setIsZoomedIn]      = useState(false);
  const [shops,           setShops]           = useState<PlaceResult[]>([]);
  const [shopsLoading,    setShopsLoading]    = useState(false);
  const [loadingShopId,   setLoadingShopId]   = useState<string | null>(null);

  // ── Filter state ─────────────────────────────────────────────────────────
  const [activeStyles,     setActiveStyles]     = useState<Set<TattooStyle>>(new Set());
  const [activeCity,       setActiveCity]       = useState<string | null>(null);
  const [showCityFilters,  setShowCityFilters]  = useState(false);

  const client           = useAuthStore(selectClientProfile);
  const { isAuthenticated } = useAuthStore();
  const { isDarkMode }   = useUIStore();

  // ── InkFlow data ──────────────────────────────────────────────────────────

  const { data: artistsResult, isLoading: artistsLoading } = useQuery({
    queryKey: queryKeys.exploreArtists({}),
    queryFn:  () => getExploreArtists(),
  });
  const artists = artistsResult?.data ?? [];

  const { data: trips = [], isLoading: tripsLoading } = useQuery({
    queryKey: ["publicTrips"],
    queryFn:  getPublicTrips,
  });

  const artistNames = Object.fromEntries(artists.map((a) => [a.id, a.displayName]));

  // ── Derived city list (unique, sorted) ───────────────────────────────────

  const availableCities = useMemo(() => {
    const cities = new Set(artists.map((a) => a.baseCity).filter(Boolean));
    return [...cities].sort();
  }, [artists]);

  // ── Filtered pins ────────────────────────────────────────────────────────

  const filteredArtists = useMemo(() => {
    return artists.filter((a) => {
      if (!a.baseCoordinates) return false;
      if (activeCity && a.baseCity !== activeCity) return false;
      if (activeStyles.size > 0 && !a.styles?.some((s) => activeStyles.has(s as TattooStyle))) return false;
      return true;
    });
  }, [artists, activeStyles, activeCity]);

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      if (!t.coordinates) return false;
      if (activeStyles.size === 0) return true;
      const artist = artists.find((a) => a.id === t.artistId);
      return artist?.styles?.some((s) => activeStyles.has(s as TattooStyle)) ?? false;
    });
  }, [trips, artists, activeStyles]);

  // ── Filter helpers ────────────────────────────────────────────────────────

  const toggleStyle = (style: TattooStyle) => {
    setActiveStyles((prev) => {
      const next = new Set(prev);
      next.has(style) ? next.delete(style) : next.add(style);
      return next;
    });
  };

  const toggleCity = (city: string) => {
    setActiveCity((prev) => (prev === city ? null : city));
    setShowCityFilters(false);
  };

  const clearFilters = () => {
    setActiveStyles(new Set());
    setActiveCity(null);
  };

  const activeFilterCount = activeStyles.size + (activeCity ? 1 : 0);

  // ── Shop search ───────────────────────────────────────────────────────────

  const searchShops = useCallback(async (lat: number, lng: number, radiusMeters = 5000) => {
    setShopsLoading(true);
    try {
      const results = await searchNearbyTattooShops(lat, lng, radiusMeters);
      setShops(results);
    } finally {
      setShopsLoading(false);
    }
  }, []);

  // ── Zoom-based search ─────────────────────────────────────────────────────

  const handleRegionChangeComplete = useCallback((r: Region) => {
    const zoomed = r.latitudeDelta < SEARCH_ZOOM_THRESHOLD;
    setIsZoomedIn(zoomed);

    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    if (!zoomed) {
      setShops([]);
      return;
    }

    const radius = Math.min(Math.round((r.latitudeDelta / 2) * 111_000), 10_000);
    searchDebounceRef.current = setTimeout(() => {
      searchShops(r.latitude, r.longitude, radius);
    }, SEARCH_DEBOUNCE_MS);
  }, [searchShops]);

  // ── Location permission ────────────────────────────────────────────────────

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      setLocationGranted(true);
      const loc = await quickPosition();
      const { latitude, longitude } = loc.coords;
      const r: Region = { latitude, longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 };
      mapRef.current?.animateToRegion(r, 800);
      searchShops(latitude, longitude);
    })();
    return () => { if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current); };
  }, []);

  // ── Card animation ────────────────────────────────────────────────────────

  useEffect(() => {
    Animated.spring(cardAnim, { toValue: selected ? 1 : 0, useNativeDriver: true, bounciness: 4 }).start();
  }, [selected]);

  const cardTranslate = cardAnim.interpolate({ inputRange: [0, 1], outputRange: [220, 0] });

  // ── Pin handlers ──────────────────────────────────────────────────────────

  const handleShopPin = async (place: PlaceResult) => {
    setLoadingShopId(place.placeId);
    const details = await getPlaceDetails(place.placeId);
    setLoadingShopId(null);
    setSelected({ kind: "shop", place: details ?? { ...place } });
  };

  // ── Action handlers ───────────────────────────────────────────────────────

  const requireAuth = (action: () => void) => {
    if (!isAuthenticated) {
      Alert.alert(t("publicMap.signInRequiredTitle"), t("publicMap.signInRequiredBody"), [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("publicMap.signIn"), onPress: () => router.push("/(auth)/login") },
        { text: t("publicMap.register"), onPress: () => router.push("/(auth)/register-client") },
      ]);
      return;
    }
    action();
  };

  const handleViewProfile = () => {
    if (!selected || selected.kind === "shop") return;
    const artistId = selected.kind === "artist" ? selected.artist.id : selected.trip.artistId;
    router.push((client ? `/(client)/artists/${artistId}` : `/(public)/explore/${artistId}`) as any);
    setSelected(null);
  };

  const handleBook = () => {
    if (!selected || selected.kind !== "artist") return;
    requireAuth(() => {
      router.push(`/(public)/request/${selected.artist.id}` as any);
      setSelected(null);
    });
  };

  const handleMessage = async () => {
    if (!selected || !client || selected.kind !== "artist") return;
    const { artist } = selected;
    setMessagingArtistId(artist.id);
    try {
      const conversationId = await getOrCreateConversation(
        artist.id, client.id,
        artist.displayName, client.displayName,
        artist.avatarUrl ?? null, client.avatarUrl ?? null
      );
      setSelected(null);
      router.push(`/(client)/messages/${conversationId}` as any);
    } finally {
      setMessagingArtistId(null);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        provider={PROVIDER_DEFAULT}
        initialRegion={DEFAULT_REGION}
        // The blue dot keeps GPS on; this screen stays mounted as a hidden
        // tab, so switch it off whenever the map is not on screen.
        showsUserLocation={locationGranted && focused}
        showsMyLocationButton={false}
        customMapStyle={isDarkMode ? DARK_MAP_STYLE : []}
        onPress={() => { setSelected(null); setShowCityFilters(false); }}
        onRegionChangeComplete={handleRegionChangeComplete}
      >
        {filteredArtists.map((artist) => (
          <MarkerPin
            key={`home-${artist.id}`}
            coordinate={{ latitude: artist.baseCoordinates!.latitude, longitude: artist.baseCoordinates!.longitude }}
            emoji="🖋️"
            color="#E8553F"
            onPress={() => setSelected({ kind: "artist", artist })}
          />
        ))}

        {filteredTrips.map((trip) => (
          <MarkerPin
            key={`trip-${trip.id}`}
            coordinate={{ latitude: trip.coordinates!.latitude, longitude: trip.coordinates!.longitude }}
            emoji="✈️"
            color="#d97706"
            onPress={() => setSelected({ kind: "trip", trip, artistName: artistNames[trip.artistId] ?? t("publicMap.artistFallback") })}
          />
        ))}

        {shops.map((shop) => (
          <MarkerPin
            key={`shop-${shop.placeId}`}
            coordinate={{ latitude: shop.latitude, longitude: shop.longitude }}
            emoji="🏪"
            color="#0d9488"
            onPress={() => handleShopPin(shop)}
          />
        ))}
      </MapView>

      {/* ── Style filter chips ── */}
      {onBack && (
        <TouchableOpacity
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          style={{ position: "absolute", top: 60, left: 10, zIndex: 2, width: 40, height: 40, borderRadius: 20, backgroundColor: "#121110", borderWidth: 1, borderColor: "#34302B", alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ color: "#EDE6DA", fontSize: 18 }}>←</Text>
        </TouchableOpacity>
      )}
      <View style={{ position: "absolute", top: 60, left: 0, right: 70, paddingLeft: onBack ? 58 : 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingRight: 8 }}
          keyboardShouldPersistTaps="always"
        >
          {/* City filter pill */}
          {availableCities.length > 0 && (
            <FilterChip
              label={activeCity ? `📍 ${activeCity}` : `📍 ${t("publicMap.city")}`}
              active={!!activeCity}
              onPress={() => setShowCityFilters((v) => !v)}
              accentColor="#0d9488"
            />
          )}

          {/* Clear pill — shown when any filter is active */}
          {activeFilterCount > 0 && (
            <FilterChip label={`✕ ${t("publicMap.clear", { count: activeFilterCount })}`} active onPress={clearFilters} accentColor="#8A8378" />
          )}

          {/* Style chips */}
          {Object.values(TattooStyle).map((style) => (
            <FilterChip
              key={style}
              label={t(`styleNames.${style}`)}
              active={activeStyles.has(style as TattooStyle)}
              onPress={() => toggleStyle(style as TattooStyle)}
            />
          ))}
        </ScrollView>

        {/* City dropdown — shown below the chip row when city pill is tapped */}
        {showCityFilters && availableCities.length > 0 && (
          <View style={{
            marginTop: 6, backgroundColor: "rgba(13,13,13,0.95)",
            borderRadius: 12, borderWidth: 1, borderColor: "#34302B",
            paddingVertical: 6, paddingHorizontal: 8, maxHeight: 180,
          }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {availableCities.map((city) => (
                <TouchableOpacity accessibilityRole="button"
                  key={city}
                  onPress={() => toggleCity(city)}
                  style={{
                    paddingVertical: 9, paddingHorizontal: 6,
                    borderBottomWidth: 1, borderBottomColor: "#1C1A18",
                    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                  }}
                >
                  <Text style={{ color: activeCity === city ? "#0d9488" : "#EDE6DA", fontSize: 14 }}>
                    {city}
                  </Text>
                  {activeCity === city && <Text style={{ color: "#0d9488", fontSize: 12 }}>✓</Text>}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* ── Legend ── */}
      <View style={{
        position: "absolute", top: 150, right: 16,
        backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 12, padding: 10, gap: 6,
      }}>
        {[
          { color: "#F07A66", labelKey: "publicMap.legendStudio" },
          { color: "#d97706", labelKey: "publicMap.legendTravel" },
          { color: "#0d9488", labelKey: "publicMap.legendShop" },
        ].map(({ color, labelKey }) => (
          <View key={labelKey} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
            <Text style={{ color: "#EDE6DA", fontSize: 10 }}>{t(labelKey)}</Text>
          </View>
        ))}
      </View>

      {/* ── Loading overlay ── */}
      {(artistsLoading || tripsLoading || shopsLoading) && (
        <View style={{
          position: "absolute", top: 108, alignSelf: "center",
          backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 20,
          paddingHorizontal: 16, paddingVertical: 8,
          flexDirection: "row", alignItems: "center", gap: 8,
        }}>
          <ActivityIndicator color="#E8553F" size="small" />
          <Text style={{ color: "#EDE6DA", fontSize: 13 }}>
            {shopsLoading ? t("publicMap.searchingShops") : t("publicMap.loadingArtists")}
          </Text>
        </View>
      )}

      {/* ── Zoom-in hint ── */}
      {!artistsLoading && !tripsLoading && !shopsLoading && !isZoomedIn && !selected && activeFilterCount === 0 && (
        <View style={{
          position: "absolute", top: 108, alignSelf: "center",
          backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 12,
          paddingHorizontal: 14, paddingVertical: 8,
        }}>
          <Text style={{ color: "#A39C90", fontSize: 13 }}>
            🔍 {t("publicMap.zoomHint")}
          </Text>
        </View>
      )}

      {/* ── My location button ── */}
      {locationGranted && (
        <TouchableOpacity accessibilityRole="button"
          accessibilityLabel={t("publicMap.myLocation")}
          onPress={async () => {
            const loc = await quickPosition(60_000);
            const { latitude, longitude } = loc.coords;
            mapRef.current?.animateToRegion({ latitude, longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 }, 600);
          }}
          style={{
            position: "absolute", bottom: selected ? 240 : 40, right: 16,
            width: 44, height: 44, borderRadius: 22,
            backgroundColor: "rgba(13,13,13,0.9)", borderWidth: 1, borderColor: "#34302B",
            alignItems: "center", justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 20 }}>📍</Text>
        </TouchableOpacity>
      )}

      {/* ── Bottom info card ── */}
      <Animated.View style={{ position: "absolute", bottom: 0, left: 0, right: 0, transform: [{ translateY: cardTranslate }] }}>
        {selected && (
          <View style={{
            backgroundColor: "#121110", borderTopLeftRadius: 20, borderTopRightRadius: 20,
            borderTopWidth: 1, borderColor: "#1C1A18", padding: 20, paddingBottom: 36,
          }}>
            {/* Artist card */}
            {selected.kind === "artist" && (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <Avatar uri={selected.artist.avatarUrl} name={selected.artist.displayName} size="lg" />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 }}>
                      <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700" }}>{selected.artist.displayName}</Text>
                      {selected.artist.isVerified && <Text style={{ fontSize: 14 }}>✓</Text>}
                    </View>
                    <Text style={{ color: "#A39C90", fontSize: 13 }}>📍 {selected.artist.baseCity}, {selected.artist.baseCountry}</Text>
                    {selected.artist.styles && selected.artist.styles.length > 0 && (
                      <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                        {selected.artist.styles.map((s) => t(`styleNames.${s}`, { defaultValue: s })).join(" · ")}
                      </Text>
                    )}
                    {selected.artist.isAcceptingRequests && (
                      <View style={{ marginTop: 4 }}>
                        <Badge label={t("publicMap.acceptingRequests")} variant="success" size="sm" />
                      </View>
                    )}
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
                  {/* Message — authenticated clients only */}
                  {client && (
                    <TouchableOpacity accessibilityRole="button"
                      onPress={handleMessage}
                      disabled={messagingArtistId === selected.artist.id}
                      style={{
                        flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: "center",
                        borderWidth: 1.5, borderColor: "#E8553F",
                        opacity: messagingArtistId === selected.artist.id ? 0.5 : 1,
                      }}
                    >
                      <Text style={{ color: "#F07A66", fontSize: 14, fontWeight: "700" }}>
                        {messagingArtistId === selected.artist.id ? "…" : t("publicMap.message")}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Book — shown when artist is accepting requests */}
                  {selected.artist.isAcceptingRequests && (
                    <TouchableOpacity accessibilityRole="button"
                      onPress={handleBook}
                      style={{ flex: 1, backgroundColor: "#C8402B", borderRadius: 12, paddingVertical: 13, alignItems: "center" }}
                    >
                      <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "700" }}>{t("publicMap.bookNow")}</Text>
                    </TouchableOpacity>
                  )}

                  {/* View Profile — always available */}
                  {!selected.artist.isAcceptingRequests && (
                    <TouchableOpacity accessibilityRole="button"
                      onPress={handleViewProfile}
                      style={{ flex: 1, backgroundColor: "#C8402B", borderRadius: 12, paddingVertical: 13, alignItems: "center" }}
                    >
                      <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "700" }}>{t("publicMap.viewProfile")}</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* View Profile link when Book Now is the primary CTA */}
                {selected.artist.isAcceptingRequests && (
                  <TouchableOpacity accessibilityRole="button" onPress={handleViewProfile} style={{ alignItems: "center", marginTop: 10 }}>
                    <Text style={{ color: "#8A8378", fontSize: 13 }}>{t("publicMap.viewFullProfile")} →</Text>
                  </TouchableOpacity>
                )}
              </>
            )}

            {/* Trip card */}
            {selected.kind === "trip" && (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <Text style={{ fontSize: 24 }}>✈️</Text>
                  <View>
                    <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700" }}>{selected.artistName}</Text>
                    <Text style={{ color: "#A39C90", fontSize: 13 }}>{selected.trip.destinationCity}, {selected.trip.destinationCountry}</Text>
                  </View>
                </View>
                <Text style={{ color: "#d97706", fontSize: 13, marginBottom: 16 }}>
                  {format(selected.trip.startDate, "d MMM", { locale: dateLocale() })} – {format(selected.trip.endDate, "d MMM yyyy", { locale: dateLocale() })}
                  {selected.trip.slotIds.length > 0 ? `  ·  ${t("publicMap.slotsAvailable", { count: selected.trip.slotIds.length })}` : ""}
                </Text>
                <TouchableOpacity accessibilityRole="button"
                  onPress={handleViewProfile}
                  style={{ backgroundColor: "#C8402B", borderRadius: 12, paddingVertical: 13, alignItems: "center" }}
                >
                  <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>{t("publicMap.viewProfile")}</Text>
                </TouchableOpacity>
              </>
            )}

            {/* Shop card */}
            {selected.kind === "shop" && (
              <>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: "#0d9488", alignItems: "center", justifyContent: "center" }}>
                    {loadingShopId === selected.place.placeId
                      ? <ActivityIndicator color="#EDE6DA" size="small" />
                      : <Text style={{ fontSize: 22 }}>🏪</Text>
                    }
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700" }}>{selected.place.name}</Text>
                    <Text style={{ color: "#A39C90", fontSize: 12, marginTop: 2 }}>{selected.place.address}</Text>
                    {selected.place.rating != null && (
                      <Text style={{ color: "#f59e0b", fontSize: 12, marginTop: 3 }}>
                        ⭐ {selected.place.rating.toFixed(1)}{selected.place.userRatingsTotal ? ` (${selected.place.userRatingsTotal})` : ""}
                      </Text>
                    )}
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {selected.place.phone && (
                    <TouchableOpacity accessibilityRole="button"
                      onPress={() => requireAuth(() => Linking.openURL(`tel:${selected.place.phone!.replace(/\s/g, "")}`))}
                      style={{ flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: "center", borderWidth: 1.5, borderColor: "#0d9488" }}
                    >
                      <Text style={{ color: "#0d9488", fontSize: 15, fontWeight: "700" }}>📞 {t("publicMap.call")}</Text>
                    </TouchableOpacity>
                  )}
                  {selected.place.website && (
                    <TouchableOpacity accessibilityRole="button"
                      onPress={() => requireAuth(() => { if (isSafeWebUrl(selected.place.website)) Linking.openURL(selected.place.website); })}
                      style={{ flex: 1, backgroundColor: "#0d9488", borderRadius: 12, paddingVertical: 13, alignItems: "center" }}
                    >
                      <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>🌐 {t("publicMap.website")}</Text>
                    </TouchableOpacity>
                  )}
                  {!selected.place.phone && !selected.place.website && (
                    <View style={{ flex: 1, alignItems: "center", paddingVertical: 12 }}>
                      <Text style={{ color: "#8A8378", fontSize: 13 }}>{t("publicMap.noContact")}</Text>
                    </View>
                  )}
                </View>
              </>
            )}
          </View>
        )}
      </Animated.View>
    </View>
  );
}
