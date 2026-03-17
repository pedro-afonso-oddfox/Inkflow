/**
 * PUBLIC MAP SCREEN — Artist Locations & Travel
 *
 * 📚 LESSON: react-native-maps renders a native map (Apple Maps on iOS,
 * Google Maps on Android). We overlay it with two types of markers:
 *
 * 🏠 Home pins  — an artist's base studio location (purple)
 * ✈️  Trip pins  — where an artist is travelling to (amber)
 *
 * Tapping a pin opens a small bottom card with the artist info and a
 * "View Profile" button. This pattern (map + bottom sheet) is the
 * standard approach for location-based discovery screens.
 *
 * expo-location: we request permission once, centre the map on the
 * user's current position (falls back to São Paulo if denied).
 */

import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Platform,
  Animated,
} from "react-native";
import MapView, { Marker, Region, PROVIDER_DEFAULT } from "react-native-maps";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { getExploreArtists, getPublicTrips } from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { Avatar, Badge } from "@components/ui";
import { ArtistProfile, Trip } from "@/types/models";
import { format } from "date-fns";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

// Default region — São Paulo, Brazil
const DEFAULT_REGION: Region = {
  latitude: -23.5505,
  longitude: -46.6333,
  latitudeDelta: 20,
  longitudeDelta: 20,
};

type SelectedPin =
  | { kind: "artist"; artist: ArtistProfile }
  | { kind: "trip"; trip: Trip; artistName: string };

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const cardAnim = useRef(new Animated.Value(0)).current;

  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [locationGranted, setLocationGranted] = useState(false);
  const [selected, setSelected] = useState<SelectedPin | null>(null);

  // Fetch artists + public trips
  const { data: artists = [], isLoading: artistsLoading } = useQuery({
    queryKey: queryKeys.exploreArtists({}),
    queryFn: () => getExploreArtists(),
  });

  const { data: trips = [], isLoading: tripsLoading } = useQuery({
    queryKey: ["publicTrips"],
    queryFn: getPublicTrips,
  });

  // Build a quick lookup from artistId → displayName for trip cards
  const artistNames = Object.fromEntries(
    artists.map((a) => [a.id, a.displayName])
  );

  // Request location permission once on mount
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      setLocationGranted(true);

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const userRegion: Region = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 8,
        longitudeDelta: 8,
      };
      setRegion(userRegion);
      mapRef.current?.animateToRegion(userRegion, 800);
    })();
  }, []);

  // Animate the bottom card in/out
  useEffect(() => {
    Animated.spring(cardAnim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  }, [selected]);

  const cardTranslate = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [200, 0],
  });

  const handleArtistPin = (artist: ArtistProfile) => {
    setSelected({ kind: "artist", artist });
  };

  const handleTripPin = (trip: Trip) => {
    setSelected({ kind: "trip", trip, artistName: artistNames[trip.artistId] ?? "Artist" });
  };

  const handleViewProfile = () => {
    if (!selected) return;
    const artistId = selected.kind === "artist" ? selected.artist.id : selected.trip.artistId;
    router.push(`/(public)/explore/${artistId}` as any);
    setSelected(null);
  };

  const isLoading = artistsLoading || tripsLoading;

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
        {/* Home studio pins */}
        {artists
          .filter((a) => a.baseCoordinates)
          .map((artist) => (
            <Marker
              key={`home-${artist.id}`}
              coordinate={{
                latitude: artist.baseCoordinates!.latitude,
                longitude: artist.baseCoordinates!.longitude,
              }}
              onPress={() => handleArtistPin(artist)}
            >
              {/* Custom callout-free marker — a coloured dot with initials */}
              <View style={{
                width: 36, height: 36, borderRadius: 18,
                backgroundColor: "#9333ea",
                borderWidth: 2.5, borderColor: "#FAFAFA",
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ color: "#FAFAFA", fontSize: 12, fontWeight: "800" }}>
                  {artist.displayName.charAt(0).toUpperCase()}
                </Text>
              </View>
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
              onPress={() => handleTripPin(trip)}
            >
              <View style={{
                width: 36, height: 36, borderRadius: 18,
                backgroundColor: "#d97706",
                borderWidth: 2.5, borderColor: "#FAFAFA",
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ fontSize: 16 }}>✈️</Text>
              </View>
            </Marker>
          ))}
      </MapView>

      {/* Loading overlay */}
      {isLoading && (
        <View style={{
          position: "absolute", top: 60, alignSelf: "center",
          backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 20,
          paddingHorizontal: 16, paddingVertical: 8,
          flexDirection: "row", alignItems: "center", gap: 8,
        }}>
          <ActivityIndicator color="#9333ea" size="small" />
          <Text style={{ color: "#FAFAFA", fontSize: 13 }}>Loading artists…</Text>
        </View>
      )}

      {/* Legend */}
      <View style={{
        position: "absolute", top: 60, right: 16,
        backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 12, padding: 10, gap: 6,
      }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: "#9333ea" }} />
          <Text style={{ color: "#FAFAFA", fontSize: 11 }}>Studio</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: "#d97706" }} />
          <Text style={{ color: "#FAFAFA", fontSize: 11 }}>Travel</Text>
        </View>
      </View>

      {/* My location button */}
      {locationGranted && (
        <TouchableOpacity
          onPress={async () => {
            const loc = await Location.getCurrentPositionAsync({});
            mapRef.current?.animateToRegion({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              latitudeDelta: 3,
              longitudeDelta: 3,
            }, 600);
          }}
          style={{
            position: "absolute", bottom: selected ? 240 : 40, right: 16,
            width: 44, height: 44, borderRadius: 22,
            backgroundColor: "rgba(13,13,13,0.9)",
            borderWidth: 1, borderColor: "#2E2E2E",
            alignItems: "center", justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 20 }}>📍</Text>
        </TouchableOpacity>
      )}

      {/* Bottom info card */}
      <Animated.View style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        transform: [{ translateY: cardTranslate }],
      }}>
        {selected && (
          <View style={{
            backgroundColor: "#0D0D0D", borderTopLeftRadius: 20, borderTopRightRadius: 20,
            borderTopWidth: 1, borderColor: "#1A1A1A",
            padding: 20, paddingBottom: 36,
          }}>
            {selected.kind === "artist" ? (
              // Artist home studio card
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <Avatar uri={selected.artist.avatarUrl} name={selected.artist.displayName} size="lg" />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 }}>
                    <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700" }}>
                      {selected.artist.displayName}
                    </Text>
                    {selected.artist.isVerified && <Text style={{ fontSize: 14 }}>✓</Text>}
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
            ) : (
              // Travel trip card
              <View>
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
                <Text style={{ color: "#d97706", fontSize: 13 }}>
                  {format(selected.trip.startDate, "MMM d")} – {format(selected.trip.endDate, "MMM d, yyyy")}
                  {selected.trip.slotIds.length > 0 ? `  ·  ${selected.trip.slotIds.length} slots available` : ""}
                </Text>
              </View>
            )}

            <TouchableOpacity
              onPress={handleViewProfile}
              style={{
                marginTop: 16, backgroundColor: "#9333ea", borderRadius: 12,
                paddingVertical: 13, alignItems: "center",
              }}
            >
              <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
                View Profile
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    </View>
  );
}
