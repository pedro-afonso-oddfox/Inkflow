/**
 * EMPTY STATE COMPONENT
 *
 * 📚 LESSON: Every list screen needs an empty state — shown when there's no data.
 * A good empty state tells the user WHY it's empty and WHAT to do next.
 * Never show a blank screen. Always give context.
 */

import React from "react";
import { View, Text } from "react-native";
import { Button } from "./Button";

interface EmptyStateProps {
  emoji?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  emoji = "🖋️",
  title,
  subtitle,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 40,
      }}
    >
      <Text style={{ fontSize: 56, marginBottom: 16 }}>{emoji}</Text>
      <Text
        style={{
          color: "#EDE6DA",
          fontSize: 18,
          fontWeight: "700",
          textAlign: "center",
          marginBottom: 8,
        }}
      >
        {title}
      </Text>
      {subtitle && (
        <Text
          style={{
            color: "#A39C90",
            fontSize: 14,
            textAlign: "center",
            lineHeight: 20,
            marginBottom: 24,
          }}
        >
          {subtitle}
        </Text>
      )}
      {actionLabel && onAction && (
        <Button variant="primary" onPress={onAction}>
          {actionLabel}
        </Button>
      )}
    </View>
  );
}
