/**
 * AVATAR COMPONENT
 *
 * Shows a user's profile picture, or their initials if no image is set.
 * Supports multiple sizes and an optional online indicator dot.
 */

import React from "react";
import { View, Text, Image } from "react-native";

type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

interface AvatarProps {
  uri?: string | null;
  name?: string;
  size?: AvatarSize;
  showOnlineIndicator?: boolean;
}

const SIZE_MAP: Record<AvatarSize, number> = {
  xs: 28,
  sm: 36,
  md: 48,
  lg: 64,
  xl: 96,
};

const FONT_SIZE_MAP: Record<AvatarSize, number> = {
  xs: 10,
  sm: 13,
  md: 17,
  lg: 22,
  xl: 34,
};

// Generate a deterministic color from the user's name
function getAvatarColor(name: string): string {
  const colors = [
    "#7c3aed", "#6d28d9", "#9333ea", "#a855f7",
    "#c026d3", "#7e22ce", "#4f46e5", "#0ea5e9",
  ];
  const index =
    name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) %
    colors.length;
  return colors[index];
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .substring(0, 2);
}

export function Avatar({
  uri,
  name = "?",
  size = "md",
  showOnlineIndicator = false,
}: AvatarProps) {
  const dimension = SIZE_MAP[size];
  const fontSize = FONT_SIZE_MAP[size];
  const indicatorSize = Math.max(8, dimension * 0.22);

  return (
    <View style={{ position: "relative", width: dimension, height: dimension }}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{
            width: dimension,
            height: dimension,
            borderRadius: dimension / 2,
            backgroundColor: "#252525",
          }}
        />
      ) : (
        <View
          style={{
            width: dimension,
            height: dimension,
            borderRadius: dimension / 2,
            backgroundColor: getAvatarColor(name),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#FAFAFA", fontSize, fontWeight: "700" }}>
            {getInitials(name)}
          </Text>
        </View>
      )}

      {showOnlineIndicator && (
        <View
          style={{
            position: "absolute",
            bottom: 1,
            right: 1,
            width: indicatorSize,
            height: indicatorSize,
            borderRadius: indicatorSize / 2,
            backgroundColor: "#10b981",
            borderWidth: 2,
            borderColor: "#0D0D0D",
          }}
        />
      )}
    </View>
  );
}
