/**
 * CARD COMPONENT
 *
 * 📚 LESSON: A Card is a container with a background, border, and shadow.
 * Almost every "item" in a list (artist, appointment, slot) lives in a Card.
 * By making it a shared component, we ensure consistent padding and styling.
 *
 * When `onPress` is provided the card is rendered as a TouchableOpacity and
 * gets `accessibilityRole="button"` automatically.
 */

import React from "react";
import { View, ViewProps, TouchableOpacity, TouchableOpacityProps } from "react-native";
import { colors, spacing, radii } from "@theme";

interface CardBaseProps {
  children: React.ReactNode;
  elevated?: boolean; // adds a slightly lighter background
  noPadding?: boolean;
}

interface CardPressableProps extends CardBaseProps, Omit<TouchableOpacityProps, "children"> {
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

interface CardStaticProps extends CardBaseProps, Omit<ViewProps, "children"> {
  onPress?: undefined;
}

type CardProps = CardPressableProps | CardStaticProps;

const cardStyle = (elevated: boolean, noPadding: boolean) => ({
  backgroundColor: elevated ? colors.bgCardElevated : colors.bgCard,
  borderRadius: radii.xl,
  borderWidth: 1,
  borderColor: colors.bgBorder,
  padding: noPadding ? 0 : spacing.lg,
  overflow: "hidden" as const,
});

export function Card({
  children,
  onPress,
  elevated = false,
  noPadding = false,
  style,
  ...props
}: CardProps) {
  if (onPress) {
    const { accessibilityLabel, accessibilityHint, ...rest } = props as CardPressableProps;
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={[cardStyle(elevated, noPadding), style]}
        {...(rest as any)}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={[cardStyle(elevated, noPadding), style]} {...(props as ViewProps)}>
      {children}
    </View>
  );
}
