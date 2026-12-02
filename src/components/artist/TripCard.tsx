/**
 * TRIP CARD COMPONENT
 * Displays an artist's travel/guest spot entry.
 */

import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Image } from "expo-image";
import { Trip } from "@/types/models";
import { Badge } from "@components/ui";
import { format, isAfter, isBefore } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";

interface TripCardProps {
  trip: Trip;
  onPress?: () => void;
  availableSlotsCount?: number;
}

function getTripStatus(trip: Trip): { labelKey: string; variant: "success" | "info" | "neutral" } {
  const now = new Date();
  if (isAfter(now, trip.endDate)) return { labelKey: "artistTrips.card.past", variant: "neutral" };
  if (isBefore(now, trip.startDate)) return { labelKey: "artistTrips.card.upcoming", variant: "info" };
  return { labelKey: "artistTrips.card.inProgress", variant: "success" };
}

export function TripCard({ trip, onPress, availableSlotsCount = 0 }: TripCardProps) {
  const { t } = useTranslation();
  const status = getTripStatus(trip);

  const content = (
    <View
      style={{
        backgroundColor: "#1C1A18",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#34302B",
        overflow: "hidden",
      }}
    >
      {/* Banner */}
      <View style={{ height: 100, backgroundColor: "#26231F" }}>
        {trip.bannerImageUrl ? (
          <Image
            source={{ uri: trip.bannerImageUrl }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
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
          <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700", flex: 1, marginRight: 8 }} numberOfLines={1}>
            {trip.title}
          </Text>
          <Badge label={t(status.labelKey)} variant={status.variant} size="sm" dot />
        </View>

        <Text style={{ color: "#A39C90", fontSize: 13, marginBottom: 6 }}>
          📍 {trip.destinationCity}, {trip.destinationCountry}
        </Text>

        <Text style={{ color: "#8A8378", fontSize: 12 }}>
          {format(trip.startDate, "d MMM", { locale: dateLocale() })} – {format(trip.endDate, "d MMM yyyy", { locale: dateLocale() })}
        </Text>

        {trip.studioName && (
          <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 2 }}>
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
              {t("artistTrips.card.slotsAvailable", { count: availableSlotsCount })}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={onPress} style={{ marginBottom: 12 }}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={{ marginBottom: 12 }}>{content}</View>;
}
