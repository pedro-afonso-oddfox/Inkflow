/**
 * LOCATION PICKER MODAL
 *
 * Reusable modal that shows a map with:
 *  - Nearby tattoo shop pins (teal, from Google Places)
 *  - A draggable "picked" marker (purple) if the user long-presses
 *
 * On selecting a pin or long-pressing, a bottom card shows the location
 * details with a "Use this location" button. The parent receives:
 *   { name, address, latitude, longitude }
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from "react-native";
import MapView, { Marker, Region, LongPressEvent, PROVIDER_DEFAULT } from "react-native-maps";
import * as Location from "expo-location";
import {
  searchNearbyTattooShops,
  getPlaceDetails,
  PlaceResult,
  PlaceDetails,
} from "@services/googlePlaces";

export interface PickedLocation {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelect: (location: PickedLocation) => void;
}

const DEFAULT_REGION: Region = {
  latitude: -23.5505,
  longitude: -46.6333,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

function MapPin({ color }: { color: string }) {
  return (
    <View style={{ alignItems: "center" }}>
      <View style={{
        width: 34, height: 34, borderRadius: 17,
        backgroundColor: color,
        borderWidth: 2, borderColor: "#FAFAFA",
        alignItems: "center", justifyContent: "center",
        shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4, shadowRadius: 4, elevation: 6,
      }}>
        <Text style={{ fontSize: 16 }}>🏪</Text>
      </View>
      <View style={{
        width: 0, height: 0,
        borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 8,
        borderLeftColor: "transparent", borderRightColor: "transparent",
        borderTopColor: color, marginTop: -1,
      }} />
    </View>
  );
}

function DropPin({ color }: { color: string }) {
  return (
    <View style={{ alignItems: "center" }}>
      <View style={{
        width: 34, height: 34, borderRadius: 17,
        backgroundColor: color,
        borderWidth: 2, borderColor: "#FAFAFA",
        alignItems: "center", justifyContent: "center",
        shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4, shadowRadius: 4, elevation: 6,
      }}>
        <Text style={{ fontSize: 16 }}>📍</Text>
      </View>
      <View style={{
        width: 0, height: 0,
        borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 8,
        borderLeftColor: "transparent", borderRightColor: "transparent",
        borderTopColor: color, marginTop: -1,
      }} />
    </View>
  );
}

export default function LocationPickerModal({ visible, onClose, onSelect }: Props) {
  const mapRef = useRef<MapView>(null);

  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [locationGranted, setLocationGranted] = useState(false);
  const [shops, setShops] = useState<PlaceResult[]>([]);
  const [shopsLoading, setShopsLoading] = useState(false);
  const [loadingShopId, setLoadingShopId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PickedLocation | null>(null);
  const [droppedPin, setDroppedPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [markersReady, setMarkersReady] = useState(false);

  const searchShops = useCallback(async (lat: number, lng: number) => {
    setShopsLoading(true);
    setMarkersReady(false);
    try {
      const results = await searchNearbyTattooShops(lat, lng);
      setShops(results);
      setTimeout(() => setMarkersReady(true), 300);
    } finally {
      setShopsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    // Reset state when modal opens
    setSelected(null);
    setDroppedPin(null);

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      setLocationGranted(true);
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = loc.coords;
      const userRegion: Region = { latitude, longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 };
      setRegion(userRegion);
      mapRef.current?.animateToRegion(userRegion, 600);
      searchShops(latitude, longitude);
    })();
  }, [visible]);

  const handleShopPin = async (shop: PlaceResult) => {
    setLoadingShopId(shop.placeId);
    const details = await getPlaceDetails(shop.placeId);
    setLoadingShopId(null);
    if (details) {
      setSelected({ name: details.name, address: details.address, latitude: details.latitude, longitude: details.longitude });
    } else {
      setSelected({ name: shop.name, address: shop.address, latitude: shop.latitude, longitude: shop.longitude });
    }
    setDroppedPin(null);
  };

  const handleLongPress = (e: LongPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setDroppedPin({ latitude, longitude });
    setSelected({ name: "Custom location", address: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`, latitude, longitude });
  };

  const handleConfirm = () => {
    if (!selected) return;
    onSelect(selected);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
        {/* Header */}
        <View style={{
          flexDirection: "row", justifyContent: "space-between", alignItems: "center",
          padding: 16, borderBottomWidth: 1, borderBottomColor: "#1A1A1A",
        }}>
          <TouchableOpacity onPress={onClose}>
            <Text style={{ color: "#9333ea", fontSize: 16 }}>Cancel</Text>
          </TouchableOpacity>
          <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700" }}>Pick Location</Text>
          <View style={{ width: 60 }} />
        </View>

        <Text style={{ color: "#A3A3A3", fontSize: 12, textAlign: "center", paddingVertical: 8 }}>
          Tap a shop pin or long-press the map to drop a pin
        </Text>

        {/* Map */}
        <View style={{ flex: 1, position: "relative" }}>
          <MapView
            ref={mapRef}
            style={{ flex: 1 }}
            provider={PROVIDER_DEFAULT}
            initialRegion={region}
            showsUserLocation={locationGranted}
            showsMyLocationButton={false}
            onPress={() => { setSelected(null); setDroppedPin(null); }}
            onLongPress={handleLongPress}
          >
            {/* Shop pins */}
            {shops.map((shop) => (
              <Marker
                key={shop.placeId}
                coordinate={{ latitude: shop.latitude, longitude: shop.longitude }}
                anchor={{ x: 0.5, y: 1 }}
                tracksViewChanges={!markersReady || loadingShopId === shop.placeId}
                onPress={() => handleShopPin(shop)}
              >
                <MapPin color={loadingShopId === shop.placeId ? "#525252" : "#0d9488"} />
              </Marker>
            ))}

            {/* Dropped pin */}
            {droppedPin && (
              <Marker
                coordinate={droppedPin}
                anchor={{ x: 0.5, y: 1 }}
                tracksViewChanges={!markersReady}
              >
                <DropPin color="#9333ea" />
              </Marker>
            )}
          </MapView>

          {/* Loading */}
          {shopsLoading && (
            <View style={{
              position: "absolute", top: 16, alignSelf: "center",
              backgroundColor: "rgba(13,13,13,0.85)", borderRadius: 20,
              paddingHorizontal: 16, paddingVertical: 8,
              flexDirection: "row", alignItems: "center", gap: 8,
            }}>
              <ActivityIndicator color="#9333ea" size="small" />
              <Text style={{ color: "#FAFAFA", fontSize: 13 }}>Searching nearby shops…</Text>
            </View>
          )}

          {/* Bottom card */}
          {selected && (
            <View style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              backgroundColor: "#0D0D0D",
              borderTopLeftRadius: 20, borderTopRightRadius: 20,
              borderTopWidth: 1, borderColor: "#1A1A1A",
              padding: 20, paddingBottom: 32,
            }}>
              <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700", marginBottom: 4 }}>
                {selected.name}
              </Text>
              <Text style={{ color: "#A3A3A3", fontSize: 13, marginBottom: 16 }}>
                📍 {selected.address}
              </Text>
              <TouchableOpacity
                onPress={handleConfirm}
                style={{
                  backgroundColor: "#9333ea", borderRadius: 12,
                  paddingVertical: 14, alignItems: "center",
                }}
              >
                <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>
                  Use this location
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
