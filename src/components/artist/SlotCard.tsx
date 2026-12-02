/**
 * SLOT CARD COMPONENT
 *
 * Displays an availability slot — used in both public (artist profile)
 * and artist (slot management) views.
 *
 * 📚 LESSON: The `onPress` prop is optional (`?`).
 * When it's not provided, the card is display-only (no touch feedback).
 * This lets us reuse one component for both interactive and read-only contexts.
 */

import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { AvailabilitySlot, SlotStatus } from "@/types/models";
import { Badge } from "@components/ui";
import { SESSION_TYPES } from "@utils/constants";
import { formatMoney } from "@utils/money";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";

interface SlotCardProps {
  slot: AvailabilitySlot;
  onPress?: () => void;
  showLocation?: boolean;
  testID?: string;
}

const STATUS_BADGE: Record<SlotStatus, { labelKey: string; variant: "success" | "warning" | "error" | "neutral" }> = {
  [SlotStatus.AVAILABLE]: { labelKey: "artistSlots.status.available", variant: "success" },
  [SlotStatus.PENDING]: { labelKey: "artistSlots.status.pending", variant: "warning" },
  [SlotStatus.BOOKED]: { labelKey: "artistSlots.status.booked", variant: "error" },
  [SlotStatus.BLOCKED]: { labelKey: "artistSlots.status.blocked", variant: "neutral" },
};

const SESSION_EMOJI: Record<string, string> = {
  full_day: "🌟",
  half_day: "⭐",
  flash: "⚡",
  consultation: "💬",
};

export function SlotCard({ slot, onPress, showLocation = false, testID }: SlotCardProps) {
  const { t } = useTranslation();
  const statusInfo = STATUS_BADGE[slot.status];
  const sessionInfo = SESSION_TYPES[slot.sessionType];
  const emoji = SESSION_EMOJI[slot.sessionType] ?? "📅";

  const content = (
    <View
      style={{
        backgroundColor: "#1C1A18",
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: "#34302B",
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
      }}
    >
      {/* Date block */}
      <View
        style={{
          width: 52,
          height: 52,
          backgroundColor: "#26231F",
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontSize: 10, color: "#F07A66", fontWeight: "700", textTransform: "uppercase" }}>
          {format(slot.startTime, "MMM", { locale: dateLocale() })}
        </Text>
        <Text style={{ fontSize: 22, color: "#EDE6DA", fontWeight: "800", lineHeight: 26 }}>
          {format(slot.startTime, "d", { locale: dateLocale() })}
        </Text>
      </View>

      {/* Info */}
      <View style={{ flex: 1 }}>
        <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700", marginBottom: 2 }}>
          {emoji} {t(`artistSlots.sessionTypes.${slot.sessionType}`)}
        </Text>
        <Text style={{ color: "#A39C90", fontSize: 13 }}>
          {format(slot.startTime, "EEE, p", { locale: dateLocale() })} · {t("artistSlots.hours", { hours: sessionInfo.hours })}
        </Text>
        {showLocation && (
          <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 2 }}>
            📍 {slot.location.city}, {slot.location.country}
          </Text>
        )}
      </View>

      {/* Status + Price */}
      <View style={{ alignItems: "flex-end", gap: 6 }}>
        <Badge label={t(statusInfo.labelKey)} variant={statusInfo.variant} size="sm" dot />
        {slot.depositRequired && (
          <Text style={{ color: "#A39C90", fontSize: 11 }}>
            {t("artistSlots.depositAmount", { amount: formatMoney(slot.depositRequired, slot.currency) })}
          </Text>
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity accessibilityRole="button" testID={testID} activeOpacity={0.8} onPress={onPress} style={{ marginBottom: 10 }}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={{ marginBottom: 10 }}>{content}</View>;
}
