/**
 * BADGE COMPONENT
 *
 * 📚 LESSON: Badges are small colored labels used to show status.
 * e.g. "Available", "Booked", "Pending" on appointment slots.
 * Different from the gamification Badge type — this is a UI chip/tag.
 */

import React from "react";
import { View, Text } from "react-native";

type BadgeVariant =
  | "success"
  | "warning"
  | "error"
  | "danger"   // alias for error
  | "info"
  | "purple"
  | "neutral"
  | "default"; // alias for neutral

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: "sm" | "md";
  dot?: boolean; // show a colored dot before the label
}

const VARIANT_STYLES: Record<
  BadgeVariant,
  { bg: string; text: string; dot: string }
> = {
  success: { bg: "#052e16", text: "#10b981", dot: "#10b981" },
  warning: { bg: "#422006", text: "#f59e0b", dot: "#f59e0b" },
  error:   { bg: "#450a0a", text: "#ef4444", dot: "#ef4444" },
  danger:  { bg: "#450a0a", text: "#ef4444", dot: "#ef4444" }, // alias for error
  info:    { bg: "#0c1a2e", text: "#38bdf8", dot: "#38bdf8" },
  purple:  { bg: "#2e1065", text: "#c084fc", dot: "#c084fc" },
  neutral: { bg: "#1A1A1A", text: "#A3A3A3", dot: "#A3A3A3" },
  default: { bg: "#1A1A1A", text: "#A3A3A3", dot: "#A3A3A3" }, // alias for neutral
};

export function Badge({
  label,
  variant = "neutral",
  size = "sm",
  dot = false,
}: BadgeProps) {
  const styles = VARIANT_STYLES[variant];
  const isSmall = size === "sm";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: styles.bg,
        borderRadius: 6,
        paddingHorizontal: isSmall ? 8 : 12,
        paddingVertical: isSmall ? 3 : 5,
        alignSelf: "flex-start",
      }}
    >
      {dot && (
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: styles.dot,
            marginRight: 5,
          }}
        />
      )}
      <Text
        style={{
          color: styles.text,
          fontSize: isSmall ? 11 : 13,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </View>
  );
}
