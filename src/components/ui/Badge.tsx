/**
 * BADGE COMPONENT
 *
 * 📚 LESSON: Badges are small colored labels used to show status.
 * e.g. "Available", "Booked", "Pending" on appointment slots.
 * Different from the gamification Badge type — this is a UI chip/tag.
 *
 * Accessibility: the dot (color-only indicator) is hidden from screen
 * readers; the full label text is announced instead.
 */

import React from "react";
import { View, Text } from "react-native";
import { colors, radii, typography } from "@theme";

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
  dot?: boolean;
  /** Override the text announced by screen readers (defaults to label). */
  accessibilityLabel?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; text: string; dot: string }> = {
  success: { bg: colors.successBg, text: colors.success, dot: colors.success },
  warning: { bg: colors.warningBg, text: colors.warning, dot: colors.warning },
  error:   { bg: colors.errorBg,   text: colors.error,   dot: colors.error },
  danger:  { bg: colors.errorBg,   text: colors.error,   dot: colors.error },
  info:    { bg: colors.infoBg,    text: colors.info,    dot: colors.info },
  purple:  { bg: "#3A1D17",        text: colors.primaryLight, dot: colors.primaryLight },
  neutral: { bg: colors.bgCard,    text: colors.textSecondary, dot: colors.textSecondary },
  default: { bg: colors.bgCard,    text: colors.textSecondary, dot: colors.textSecondary },
};

export function Badge({
  label,
  variant = "neutral",
  size = "sm",
  dot = false,
  accessibilityLabel,
}: BadgeProps) {
  const styles = VARIANT_STYLES[variant];
  const isSmall = size === "sm";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: styles.bg,
        borderRadius: radii.sm,
        paddingHorizontal: isSmall ? 8 : 12,
        paddingVertical: isSmall ? 3 : 5,
        alignSelf: "flex-start",
      }}
      accessibilityLabel={accessibilityLabel ?? label}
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
          accessible={false}
        />
      )}
      <Text
        style={{
          color: styles.text,
          fontSize: isSmall ? typography.xs : typography.base,
          fontWeight: typography.semibold,
        }}
        accessible={false}
      >
        {label}
      </Text>
    </View>
  );
}
