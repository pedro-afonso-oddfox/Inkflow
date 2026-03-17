/**
 * TRIP CARD COMPONENT
 * Displays an artist's travel/guest spot entry.
 */

import React from "react";
import { View, Text, Image, TouchableOpacity } from "react-native";
import { Trip } from "@/types/models";
import { Badge } from "@components/ui";
import { format, isAfter, isBefore } from "date-fns";

interface TripCardProps {
  trip: Trip;
  onPress?: () => void;
  availableSlotsCount?: number;
}

function getTripStatus(trip: Trip): { label: string; variant: "success" | "info" | "neutral" } {
  const now = new Date();
  if (isAfter(now, trip.endDate)) return { label: "Past", variant: "neutral" };
  if (isBefore(now, trip.startDate)) return { label: "Upcoming", variant: "info" };
  return { label: "In Progress", variant: "success" };
}

export function TripCard({ trip, onPress, availableSlotsCount = 0 }: TripCardProps) {
  const status = getTripStatus(trip);

  const content = (
    <View
      style={{
        backgroundColor: "#1A1A1A",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#2E2E2E",
        overflow: "hidden",
      }}
    >
      {/* Banner */}
      <View style={{ height: 100, backgroundColor: "#252525" }}>
        {trip.bannerImageUrl ? (
          <Image
            source={{ uri: trip.bannerImageUrl }}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
          />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 36 }}>✈️</Text>
          </View>
        )}
      </View>

      {/* Content */}
      <View style={{ padding: 14 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
          <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700", flex: 1, marginRight: 8 }} numberOfLines={1}>
            {trip.title}
          </Text>
          <Badge label={status.label} variant={status.variant} size="sm" dot />
        </View>

        <Text style={{ color: "#A3A3A3", fontSize: 13, marginBottom: 6 }}>
          📍 {trip.destinationCity}, {trip.destinationCountry}
        </Text>

        <Text style={{ color: "#525252", fontSize: 12 }}>
          {format(trip.startDate, "MMM d")} – {format(trip.endDate, "MMM d, yyyy")}
        </Text>

        {trip.studioName && (
          <Text style={{ color: "#525252", fontSize: 12, marginTop: 2 }}>
            🏢 {trip.studioName}
          </Text>
        )}

        {availableSlotsCount > 0 && (
          <View
            style={{
              marginTop: 10,
              backgroundColor: "#052e16",
              borderRadius: 8,
              padding: 8,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Text style={{ fontSize: 14 }}>📅</Text>
            <Text style={{ color: "#10b981", fontSize: 13, fontWeight: "600" }}>
              {availableSlotsCount} slot{availableSlotsCount !== 1 ? "s" : ""} available
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={{ marginBottom: 12 }}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={{ marginBottom: 12 }}>{content}</View>;
}
