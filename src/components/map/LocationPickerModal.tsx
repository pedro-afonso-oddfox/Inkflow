/**
 * VENUE SEARCH MODAL — for Artist Trip Creation
 *
 * Opens a map at world level. As the artist zooms into a city,
 * nearby tattoo shops appear automatically (Google Places nearby search).
 * The artist can:
 *   - Pan / zoom freely — shops refresh as the view changes
 *   - Tap a pin → see name, address, rating, phone, website
 *   - Tap Call / Website to contact the shop (marked as "contacted")
 *   - Tap "Set as Destination" to confirm the venue for the trip
 *   - Long-press anywhere to drop a custom pin
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Linking,
} from "react-native";
import { useTranslation } from "react-i18next";
import MapView, { Marker, Region, LongPressEvent, PROVIDER_DEFAULT } from "react-native-maps";
import * as Location from "expo-location";
import {
  searchNearbyTattooShops,
  geocodeCity,
  reverseGeocode,
  getPlaceDetails,
  PlaceResult,
  PlaceDetails,
} from "@services/googlePlaces";
import { isSafeWebUrl } from "@utils/safeUrl";

export interface PickedLocation {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  phone?: string;
  website?: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelect: (location: PickedLocation) => void;
  destinationCity?: string;
  destinationCountry?: string;
}

const SEARCH_ZOOM_THRESHOLD = 0.4;
const SEARCH_DEBOUNCE_MS = 800;

const WORLD_REGION: Region = {
  latitude: 20,
  longitude: 0,
  latitudeDelta: 60,
  longitudeDelta: 60,
};

// ─── Self-contained marker ─────────────────────────────────────────────────────
// Owns its own tracksViewChanges so state changes here never re-render siblings.
// When emoji/color change (e.g. shop becomes "contacted"), tracks resets to true
// so the map takes a fresh snapshot, then onLayout flips it back to false.

interface MarkerShopPinProps {
  coordinate: { latitude: number; longitude: number };
  color: string;
  emoji: string;
  onPress?: () => void;
}

function MarkerShopPin({ coordinate, color, emoji, onPress }: MarkerShopPinProps) {
  const [tracks, setTracks] = useState(true);

  // Re-snapshot whenever visual content changes
  useEffect(() => {
    setTracks(true);
  }, [emoji, color]);

  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={tracks}
      onPress={onPress}
    >
      <View
        style={{ alignItems: "center" }}
        onLayout={() => setTracks(false)}
      >
        <View style={{
          width: 36, height: 36, borderRadius: 18,
          backgroundColor: color,
          borderWidth: 2, borderColor: "#EDE6DA",
          alignItems: "center", justifyContent: "center",
          shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.4, shadowRadius: 4, elevation: 6,
        }}>
          <Text style={{ fontSize: 16 }}>{emoji}</Text>
        </View>
        <View style={{
          width: 0, height: 0,
          borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 8,
          borderLeftColor: "transparent", borderRightColor: "transparent",
          borderTopColor: color, marginTop: -1,
        }} />
      </View>
    </Marker>
  );
}

// ─── Modal ─────────────────────────────────────────────────────────────────────

export default function LocationPickerModal({
  visible,
  onClose,
  onSelect,
  destinationCity,
  destinationCountry,
}: Props) {
  const { t } = useTranslation();
  const mapRef = useRef<MapView>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRegionRef = useRef<Region>(WORLD_REGION);

  const [locationGranted, setLocationGranted] = useState(false);
  const [shops, setShops] = useState<PlaceResult[]>([]);
  const [shopsLoading, setShopsLoading] = useState(false);
  const [loadingShopId, setLoadingShopId] = useState<string | null>(null);
  const [selectedShop, setSelectedShop] = useState<PlaceDetails | null>(null);
  const [droppedPin, setDroppedPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isZoomedIn, setIsZoomedIn] = useState(false);
  const [contactedIds, setContactedIds] = useState<Set<string>>(new Set());

  const searchAtRegion = useCallback(async (r: Region) => {
    setShopsLoading(true);
    try {
      const radius = Math.min(Math.round((r.latitudeDelta / 2) * 111_000), 10_000);
      const results = await searchNearbyTattooShops(r.latitude, r.longitude, radius);
      setShops(results);
    } finally {
      setShopsLoading(false);
    }
  }, []);

  const handleRegionChangeComplete = useCallback((r: Region) => {
    currentRegionRef.current = r;
    const zoomed = r.latitudeDelta < SEARCH_ZOOM_THRESHOLD;
    setIsZoomedIn(zoomed);

    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    if (!zoomed) {
      setShops([]);
      return;
    }

    searchDebounceRef.current = setTimeout(() => searchAtRegion(r), SEARCH_DEBOUNCE_MS);
  }, [searchAtRegion]);

  // On open: fly to destination city or user location
  useEffect(() => {
    if (!visible) return;

    setSelectedShop(null);
    setDroppedPin(null);
    setContactedIds(new Set());
    setShops([]);
    setIsZoomedIn(false);

    (async () => {
      if (destinationCity && destinationCountry) {
        const coords = await geocodeCity(destinationCity, destinationCountry);
        if (coords) {
          const cityRegion: Region = {
            latitude: coords.latitude,
            longitude: coords.longitude,
            latitudeDelta: 0.15,
            longitudeDelta: 0.15,
          };
          currentRegionRef.current = cityRegion;
          setIsZoomedIn(true);
          mapRef.current?.animateToRegion(cityRegion, 800);
          searchAtRegion(cityRegion);
        }
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      setLocationGranted(true);
      const loc =
        (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 }).catch(() => null)) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const { latitude, longitude } = loc.coords;
      const r: Region = { latitude, longitude, latitudeDelta: 3, longitudeDelta: 3 };
      currentRegionRef.current = r;
      mapRef.current?.animateToRegion(r, 600);
    })();

    return () => { if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current); };
  }, [visible, destinationCity, destinationCountry]);

  const handleShopPin = async (shop: PlaceResult) => {
    setLoadingShopId(shop.placeId);
    const details = await getPlaceDetails(shop.placeId);
    setLoadingShopId(null);
    setSelectedShop(details ?? { ...shop });
    setDroppedPin(null);
  };

  const handleLongPress = (e: LongPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setDroppedPin({ latitude, longitude });
    setSelectedShop({
      placeId: "custom",
      name: t("ui.locationPicker.customLocation"),
      address: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
      latitude,
      longitude,
    });
  };

  const handleContact = (type: "phone" | "website") => {
    if (!selectedShop) return;
    if (type === "phone" && selectedShop.phone) Linking.openURL(`tel:${selectedShop.phone.replace(/\s/g, "")}`);
    else if (type === "website" && isSafeWebUrl(selectedShop.website)) Linking.openURL(selectedShop.website);
    setContactedIds((prev) => new Set([...prev, selectedShop.placeId]));
  };

  const handleConfirm = async () => {
    if (!selectedShop) return;
    const geo = await reverseGeocode(selectedShop.latitude, selectedShop.longitude);
    onSelect({
      name: selectedShop.name,
      address: selectedShop.address,
      latitude: selectedShop.latitude,
      longitude: selectedShop.longitude,
      city: geo?.city,
      country: geo?.country,
      phone: selectedShop.phone,
      website: selectedShop.website,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#121110" }}>
        {/* Header */}
        <View style={{
          flexDirection: "row", justifyContent: "space-between", alignItems: "center",
          padding: 16, borderBottomWidth: 1, borderBottomColor: "#1C1A18",
        }}>
          <TouchableOpacity accessibilityRole="button" onPress={onClose}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>{t("common.cancel")}</Text>
          </TouchableOpacity>
          <View style={{ alignItems: "center" }}>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>{t("ui.locationPicker.title")}</Text>
            {destinationCity && (
              <Text style={{ color: "#A39C90", fontSize: 12 }}>{destinationCity}, {destinationCountry}</Text>
            )}
          </View>
          <View style={{ width: 60 }} />
        </View>

        {/* Contacted banner */}
        {contactedIds.size > 0 && (
          <View style={{
            backgroundColor: "#0d9488", paddingHorizontal: 16, paddingVertical: 6,
            flexDirection: "row", alignItems: "center", gap: 8,
          }}>
            <Text style={{ fontSize: 14 }}>✅</Text>
            <Text style={{ color: "#EDE6DA", fontSize: 13 }}>
              {t("ui.locationPicker.contactedCount", { count: contactedIds.size })}
            </Text>
          </View>
        )}

        {/* Map */}
        <View style={{ flex: 1, position: "relative" }}>
          <MapView
            ref={mapRef}
            style={{ flex: 1 }}
            provider={PROVIDER_DEFAULT}
            initialRegion={WORLD_REGION}
            showsUserLocation={locationGranted}
            showsMyLocationButton={false}
            onPress={() => { setSelectedShop(null); setDroppedPin(null); }}
            onLongPress={handleLongPress}
            onRegionChangeComplete={handleRegionChangeComplete}
          >
            {shops.map((shop) => {
              const isContacted = contactedIds.has(shop.placeId);
              const isLoading = loadingShopId === shop.placeId;
              return (
                <MarkerShopPin
                  key={shop.placeId}
                  coordinate={{ latitude: shop.latitude, longitude: shop.longitude }}
                  color={isContacted ? "#10b981" : "#0d9488"}
                  emoji={isLoading ? "⌛" : isContacted ? "✅" : "🏪"}
                  onPress={() => handleShopPin(shop)}
                />
              );
            })}

            {droppedPin && (
              <MarkerShopPin
                key="dropped"
                coordinate={droppedPin}
                color="#E8553F"
                emoji="📍"
              />
            )}
          </MapView>

          {/* Loading */}
          {shopsLoading && (
            <View style={{
              position: "absolute", top: 16, alignSelf: "center",
              backgroundColor: "rgba(13,13,13,0.9)", borderRadius: 20,
              paddingHorizontal: 16, paddingVertical: 8,
              flexDirection: "row", alignItems: "center", gap: 8,
            }}>
              <ActivityIndicator color="#0d9488" size="small" />
              <Text style={{ color: "#EDE6DA", fontSize: 13 }}>{t("ui.locationPicker.searching")}</Text>
            </View>
          )}

          {/* Zoom hint */}
          {!shopsLoading && !isZoomedIn && !selectedShop && (
            <View style={{
              position: "absolute", top: 16, alignSelf: "center",
              backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 12,
              paddingHorizontal: 14, paddingVertical: 10,
            }}>
              <Text style={{ color: "#A39C90", fontSize: 13, textAlign: "center" }}>
                🔍 {t("ui.locationPicker.zoomHint")}
              </Text>
            </View>
          )}

          {/* No results */}
          {!shopsLoading && isZoomedIn && shops.length === 0 && !selectedShop && (
            <View style={{
              position: "absolute", top: 16, alignSelf: "center",
              backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 12,
              paddingHorizontal: 14, paddingVertical: 10,
            }}>
              <Text style={{ color: "#A39C90", fontSize: 13, textAlign: "center" }}>
                {t("ui.locationPicker.noResults")}
              </Text>
            </View>
          )}

          {/* Bottom card */}
          {selectedShop && (
            <View style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              backgroundColor: "#121110",
              borderTopLeftRadius: 20, borderTopRightRadius: 20,
              borderTopWidth: 1, borderColor: "#1C1A18",
              padding: 20, paddingBottom: 32,
            }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                <View style={{
                  width: 42, height: 42, borderRadius: 10,
                  backgroundColor: contactedIds.has(selectedShop.placeId) ? "#10b981" : "#0d9488",
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={{ fontSize: 20 }}>
                    {contactedIds.has(selectedShop.placeId) ? "✅" : "🏪"}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>{selectedShop.name}</Text>
                  <Text style={{ color: "#A39C90", fontSize: 12, marginTop: 2 }}>{selectedShop.address}</Text>
                  {selectedShop.rating != null && (
                    <Text style={{ color: "#f59e0b", fontSize: 12, marginTop: 3 }}>
                      ⭐ {selectedShop.rating.toFixed(1)}{selectedShop.userRatingsTotal ? ` (${selectedShop.userRatingsTotal})` : ""}
                    </Text>
                  )}
                  {contactedIds.has(selectedShop.placeId) && (
                    <Text style={{ color: "#10b981", fontSize: 12, marginTop: 3, fontWeight: "600" }}>✓ {t("ui.locationPicker.contacted")}</Text>
                  )}
                </View>
              </View>

              <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
                {selectedShop.phone && (
                  <TouchableOpacity accessibilityRole="button"
                    onPress={() => handleContact("phone")}
                    style={{ flex: 1, borderRadius: 10, paddingVertical: 11, alignItems: "center", borderWidth: 1.5, borderColor: "#0d9488" }}
                  >
                    <Text style={{ color: "#0d9488", fontSize: 14, fontWeight: "700" }}>📞 {t("ui.locationPicker.call")}</Text>
                  </TouchableOpacity>
                )}
                {selectedShop.website && (
                  <TouchableOpacity accessibilityRole="button"
                    onPress={() => handleContact("website")}
                    style={{ flex: 1, borderRadius: 10, paddingVertical: 11, alignItems: "center", borderWidth: 1.5, borderColor: "#0d9488" }}
                  >
                    <Text style={{ color: "#0d9488", fontSize: 14, fontWeight: "700" }}>🌐 {t("ui.locationPicker.website")}</Text>
                  </TouchableOpacity>
                )}
                {!selectedShop.phone && !selectedShop.website && selectedShop.placeId !== "custom" && (
                  <Text style={{ color: "#8A8378", fontSize: 13, flex: 1, textAlign: "center", paddingVertical: 11 }}>
                    {t("ui.locationPicker.noContact")}
                  </Text>
                )}
              </View>

              <TouchableOpacity accessibilityRole="button"
                onPress={handleConfirm}
                style={{ backgroundColor: "#C8402B", borderRadius: 12, paddingVertical: 14, alignItems: "center" }}
              >
                <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>{t("ui.locationPicker.confirm")}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
