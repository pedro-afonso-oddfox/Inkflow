/**
 * SHARED MAP SCREEN — Artist Locations, Travel & Nearby Shops
 *
 * Three types of pins:
 *  🖋️ Purple  — InkFlow artist home studio
 *  ✈️ Amber   — Artist travel trip
 *  🏪 Teal    — Nearby tattoo shop (Google Places)
 *
 * Tapping a shop pin fetches full details (phone, website) then shows
 * a bottom card. Contact actions (Call / Website) require the user to
 * be logged in — guests are redirected to login/register.
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Linking,
  Alert,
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
import { ArtistProfile, Trip } from "@/types/models";
import { format } from "date-fns";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import {
  searchNearbyTattooShops,
  getPlaceDetails,
  PlaceResult,
  PlaceDetails,
} from "@services/googlePlaces";

// ─── Pin component ─────────────────────────────────────────────────────────────

function MapPin({ emoji, color }: { emoji: string; color: string }) {
  return (
    <View style={{ alignItems: "center" }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: color,
          borderWidth: 2.5,
          borderColor: "#FAFAFA",
          alignItems: "center",
          justifyContent: "center",
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.4,
          shadowRadius: 4,
          elevation: 6,
        }}
      >
        <Text style={{ fontSize: 18 }}>{emoji}</Text>
      </View>
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: 6,
          borderRightWidth: 6,
          borderTopWidth: 10,
          borderLeftColor: "transparent",
          borderRightColor: "transparent",
          borderTopColor: color,
          marginTop: -1,
        }}
      />
    </View>
  );
}

// ─── Types ─────────────────────────────────────────────────────────────────────

const DEFAULT_REGION: Region = {
  latitude: -23.5505,
  longitude: -46.6333,
  latitudeDelta: 20,
  longitudeDelta: 20,
};

type SelectedPin =
  | { kind: "artist"; artist: ArtistProfile }
  | { kind: "trip"; trip: Trip; artistName: string }
  | { kind: "shop"; place: PlaceDetails };

// ─── Component ─────────────────────────────────────────────────────────────────

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const cardAnim = useRef(new Animated.Value(0)).current;

  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [locationGranted, setLocationGranted] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selected, setSelected] = useState<SelectedPin | null>(null);
  const [messagingArtistId, setMessagingArtistId] = useState<string | null>(null);

  // Nearby shops state
  const [shops, setShops] = useState<PlaceResult[]>([]);
  const [shopsLoading, setShopsLoading] = useState(false);
  const [loadingShopId, setLoadingShopId] = useState<string | null>(null);
  // tracksViewChanges must be true on first render so custom views paint,
  // then false to stop blinking on every state change.
  const [markersReady, setMarkersReady] = useState(false);

  const client = useAuthStore(selectClientProfile);
  const { isAuthenticated } = useAuthStore();

  // ── InkFlow data ──────────────────────────────────────────────────────────

  const { data: artists = [], isLoading: artistsLoading } = useQuery({
    queryKey: queryKeys.exploreArtists({}),
    queryFn: () => getExploreArtists(),
  });

  const { data: trips = [], isLoading: tripsLoading } = useQuery({
    queryKey: ["publicTrips"],
    queryFn: getPublicTrips,
  });

  const artistNames = Object.fromEntries(artists.map((a) => [a.id, a.displayName]));

  // Let artist/trip markers paint once data arrives, then lock tracksViewChanges off
  useEffect(() => {
    if (!artistsLoading && !tripsLoading) {
      setMarkersReady(false);
      const t = setTimeout(() => setMarkersReady(true), 300);
      return () => clearTimeout(t);
    }
  }, [artistsLoading, tripsLoading]);

  // ── Location + shop search ────────────────────────────────────────────────

  const searchShops = useCallback(async (lat: number, lng: number) => {
    setShopsLoading(true);
    setMarkersReady(false);
    try {
      const results = await searchNearbyTattooShops(lat, lng);
      setShops(results);
      // Allow one render cycle with tracksViewChanges=true, then lock it off
      setTimeout(() => setMarkersReady(true), 300);
    } finally {
      setShopsLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      setLocationGranted(true);

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = loc.coords;
      const userRegion: Region = { latitude, longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 };
      setRegion(userRegion);
      setUserCoords({ lat: latitude, lng: longitude });
      mapRef.current?.animateToRegion(userRegion, 800);
      searchShops(latitude, longitude);
    })();
  }, []);

  // ── Card animation ────────────────────────────────────────────────────────

  useEffect(() => {
    Animated.spring(cardAnim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  }, [selected]);

  const cardTranslate = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [220, 0],
  });

  // ── Pin handlers ──────────────────────────────────────────────────────────

  const handleArtistPin = (artist: ArtistProfile) =>
    setSelected({ kind: "artist", artist });

  const handleTripPin = (trip: Trip) =>
    setSelected({ kind: "trip", trip, artistName: artistNames[trip.artistId] ?? "Artist" });

  const handleShopPin = async (place: PlaceResult) => {
    setLoadingShopId(place.placeId);
    const details = await getPlaceDetails(place.placeId);
    setLoadingShopId(null);
    if (details) {
      setSelected({ kind: "shop", place: details });
    } else {
      // Fallback to basic info without phone/website
      setSelected({ kind: "shop", place: { ...place } });
    }
  };

  // ── Action handlers ───────────────────────────────────────────────────────

  const requireAuth = (action: () => void) => {
    if (!isAuthenticated) {
      Alert.alert(
        "Sign in required",
        "Create a free account or sign in to contact this studio.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => router.push("/(auth)/login") },
          { text: "Register", onPress: () => router.push("/(auth)/register-client") },
        ]
      );
      return;
    }
    action();
  };

  const handleViewProfile = () => {
    if (!selected) return;
    if (selected.kind === "shop") return; // no profile for external shops
    const artistId =
      selected.kind === "artist" ? selected.artist.id : selected.trip.artistId;
    if (client) {
      router.push(`/(client)/artists/${artistId}` as any);
    } else {
      router.push(`/(public)/explore/${artistId}` as any);
    }
    setSelected(null);
  };

  const handleMessage = async () => {
    if (!selected || !client || selected.kind !== "artist") return;
    const { artist } = selected;
    setMessagingArtistId(artist.id);
    try {
      const conversationId = await getOrCreateConversation(
        artist.id,
        client.id,
        artist.displayName,
        client.displayName,
        artist.avatarUrl ?? null,
        client.avatarUrl ?? null
      );
      setSelected(null);
      router.push(`/(client)/messages/${conversationId}` as any);
    } finally {
      setMessagingArtistId(null);
    }
  };

  const isLoading = artistsLoading || tripsLoading;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        provider={PROVIDER_DEFAULT}
        initialRegion={region}
        showsUserLocation={locationGranted}
        showsMyLocationButton={false}
        onPress={() => setSelected(null)}
      >
        {/* InkFlow studio pins */}
        {artists
          .filter((a) => a.baseCoordinates)
          .map((artist) => (
            <Marker
              key={`home-${artist.id}`}
              coordinate={{
                latitude: artist.baseCoordinates!.latitude,
                longitude: artist.baseCoordinates!.longitude,
              }}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={!markersReady}
              onPress={() => handleArtistPin(artist)}
            >
              <MapPin emoji="🖋️" color="#9333ea" />
            </Marker>
          ))}

        {/* Trip pins */}
        {trips
          .filter((t) => t.coordinates)
          .map((trip) => (
            <Marker
              key={`trip-${trip.id}`}
              coordinate={{
                latitude: trip.coordinates!.latitude,
                longitude: trip.coordinates!.longitude,
              }}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={!markersReady}
              onPress={() => handleTripPin(trip)}
            >
              <MapPin emoji="✈️" color="#d97706" />
            </Marker>
          ))}

        {/* Google Places shop pins */}
        {shops.map((shop) => (
          <Marker
            key={`shop-${shop.placeId}`}
            coordinate={{ latitude: shop.latitude, longitude: shop.longitude }}
            anchor={{ x: 0.5, y: 1 }}
            tracksViewChanges={!markersReady || loadingShopId === shop.placeId}
            onPress={() => handleShopPin(shop)}
          >
            <MapPin
              emoji={loadingShopId === shop.placeId ? "⌛" : "🏪"}
              color="#0d9488"
            />
          </Marker>
        ))}
      </MapView>

      {/* Loading overlay */}
      {(isLoading || shopsLoading) && (
        <View
          style={{
            position: "absolute",
            top: 60,
            alignSelf: "center",
            backgroundColor: "rgba(13,13,13,0.85)",
            borderRadius: 20,
            paddingHorizontal: 16,
            paddingVertical: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <ActivityIndicator color="#9333ea" size="small" />
          <Text style={{ color: "#FAFAFA", fontSize: 13 }}>
            {shopsLoading ? "Searching nearby shops…" : "Loading artists…"}
          </Text>
        </View>
      )}

      {/* Legend */}
      <View
        style={{
          position: "absolute",
          top: 60,
          right: 16,
          backgroundColor: "rgba(13,13,13,0.85)",
          borderRadius: 12,
          padding: 10,
          gap: 6,
        }}
      >
        {[
          { color: "#9333ea", label: "InkFlow Studio" },
          { color: "#d97706", label: "Travel" },
          { color: "#0d9488", label: "Nearby Shop" },
        ].map(({ color, label }) => (
          <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
            <Text style={{ color: "#FAFAFA", fontSize: 10 }}>{label}</Text>
          </View>
        ))}
      </View>

      {/* My location + re-search button */}
      {locationGranted && (
        <View style={{ position: "absolute", bottom: selected ? 240 : 40, right: 16, gap: 10 }}>
          {userCoords && (
            <TouchableOpacity
              onPress={() => searchShops(userCoords.lat, userCoords.lng)}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "rgba(13,13,13,0.9)",
                borderWidth: 1,
                borderColor: "#2E2E2E",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 18 }}>🔄</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={async () => {
              const loc = await Location.getCurrentPositionAsync({});
              const { latitude, longitude } = loc.coords;
              mapRef.current?.animateToRegion(
                { latitude, longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 },
                600
              );
            }}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "rgba(13,13,13,0.9)",
              borderWidth: 1,
              borderColor: "#2E2E2E",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 20 }}>📍</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Bottom info card */}
      <Animated.View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          transform: [{ translateY: cardTranslate }],
        }}
      >
        {selected && (
          <View
            style={{
              backgroundColor: "#0D0D0D",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              borderTopWidth: 1,
              borderColor: "#1A1A1A",
              padding: 20,
              paddingBottom: 36,
            }}
          >
            {/* ── Artist card ── */}
            {selected.kind === "artist" && (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                  <Avatar
                    uri={selected.artist.avatarUrl}
                    name={selected.artist.displayName}
                    size="lg"
                  />
                  <View style={{ flex: 1 }}>
                    <View
                      style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 }}
                    >
                      <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700" }}>
                        {selected.artist.displayName}
                      </Text>
                      {selected.artist.isVerified && (
                        <Text style={{ fontSize: 14 }}>✓</Text>
                      )}
                    </View>
                    <Text style={{ color: "#A3A3A3", fontSize: 13 }}>
                      📍 {selected.artist.baseCity}, {selected.artist.baseCountry}
                    </Text>
                    {selected.artist.isAcceptingRequests && (
                      <View style={{ marginTop: 4 }}>
                        <Badge label="Accepting requests" variant="success" size="sm" />
                      </View>
                    )}
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
                  {client && (
                    <TouchableOpacity
                      onPress={handleMessage}
                      disabled={messagingArtistId === selected.artist.id}
                      style={{
                        flex: 1,
                        borderRadius: 12,
                        paddingVertical: 13,
                        alignItems: "center",
                        borderWidth: 1.5,
                        borderColor: "#9333ea",
                        opacity: messagingArtistId === selected.artist.id ? 0.5 : 1,
                      }}
                    >
                      <Text style={{ color: "#9333ea", fontSize: 15, fontWeight: "700" }}>
                        {messagingArtistId === selected.artist.id ? "…" : "Message"}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={handleViewProfile}
                    style={{
                      flex: 1,
                      backgroundColor: "#9333ea",
                      borderRadius: 12,
                      paddingVertical: 13,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
                      View Profile
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* ── Trip card ── */}
            {selected.kind === "trip" && (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <Text style={{ fontSize: 24 }}>✈️</Text>
                  <View>
                    <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700" }}>
                      {selected.artistName}
                    </Text>
                    <Text style={{ color: "#A3A3A3", fontSize: 13 }}>
                      {selected.trip.destinationCity}, {selected.trip.destinationCountry}
                    </Text>
                  </View>
                </View>
                <Text style={{ color: "#d97706", fontSize: 13, marginBottom: 16 }}>
                  {format(selected.trip.startDate, "MMM d")} –{" "}
                  {format(selected.trip.endDate, "MMM d, yyyy")}
                  {selected.trip.slotIds.length > 0
                    ? `  ·  ${selected.trip.slotIds.length} slots available`
                    : ""}
                </Text>
                <TouchableOpacity
                  onPress={handleViewProfile}
                  style={{
                    backgroundColor: "#9333ea",
                    borderRadius: 12,
                    paddingVertical: 13,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
                    View Profile
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {/* ── Google Places shop card ── */}
            {selected.kind === "shop" && (
              <>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 10,
                      backgroundColor: "#0d9488",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 22 }}>🏪</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700" }}>
                      {selected.place.name}
                    </Text>
                    <Text style={{ color: "#A3A3A3", fontSize: 12, marginTop: 2 }}>
                      {selected.place.address}
                    </Text>
                    {selected.place.rating != null && (
                      <Text style={{ color: "#f59e0b", fontSize: 12, marginTop: 3 }}>
                        ⭐ {selected.place.rating.toFixed(1)}
                        {selected.place.userRatingsTotal
                          ? ` (${selected.place.userRatingsTotal})`
                          : ""}
                      </Text>
                    )}
                  </View>
                </View>

                {/* Contact actions */}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {selected.place.phone && (
                    <TouchableOpacity
                      onPress={() =>
                        requireAuth(() =>
                          Linking.openURL(`tel:${selected.place.phone!.replace(/\s/g, "")}`)
                        )
                      }
                      style={{
                        flex: 1,
                        borderRadius: 12,
                        paddingVertical: 13,
                        alignItems: "center",
                        borderWidth: 1.5,
                        borderColor: "#0d9488",
                      }}
                    >
                      <Text style={{ color: "#0d9488", fontSize: 15, fontWeight: "700" }}>
                        📞 Call
                      </Text>
                    </TouchableOpacity>
                  )}
                  {selected.place.website && (
                    <TouchableOpacity
                      onPress={() =>
                        requireAuth(() => Linking.openURL(selected.place.website!))
                      }
                      style={{
                        flex: 1,
                        backgroundColor: "#0d9488",
                        borderRadius: 12,
                        paddingVertical: 13,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
                        🌐 Website
                      </Text>
                    </TouchableOpacity>
                  )}
                  {!selected.place.phone && !selected.place.website && (
                    <View style={{ flex: 1, alignItems: "center", paddingVertical: 12 }}>
                      <Text style={{ color: "#525252", fontSize: 13 }}>No contact info available</Text>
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
