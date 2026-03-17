/**
 * CARD COMPONENT
 *
 * 📚 LESSON: A Card is a container with a background, border, and shadow.
 * Almost every "item" in a list (artist, appointment, slot) lives in a Card.
 * By making it a shared component, we ensure consistent padding and styling.
 */

import React from "react";
import { View, ViewProps, TouchableOpacity } from "react-native";

interface CardProps extends ViewProps {
  children: React.ReactNode;
  onPress?: () => void;
  elevated?: boolean; // adds a slightly lighter background
  noPadding?: boolean;
}

export function Card({
  children,
  onPress,
  elevated = false,
  noPadding = false,
  style,
  ...props
}: CardProps) {
  const backgroundColor = elevated ? "#252525" : "#1A1A1A";
  const padding = noPadding ? 0 : 16;

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        style={[
          {
            backgroundColor,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#2E2E2E",
            padding,
            overflow: "hidden",
          },
          style,
        ]}
        {...(props as any)}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View
      style={[
        {
          backgroundColor,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "#2E2E2E",
          padding,
          overflow: "hidden",
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}
