/**
 * PROGRESS BAR COMPONENT
 *
 * 📚 LESSON: Animated.Value lets us animate a value smoothly over time.
 * Instead of jumping from 20% to 80%, Animated.timing interpolates every
 * frame between the two values — that's what makes it feel smooth.
 *
 * `useNativeDriver: false` is required here because we're animating `width`
 * (a layout property). Native driver only works with opacity/transform.
 */

import React, { useEffect, useRef } from "react";
import { View, Text, Animated } from "react-native";

interface ProgressBarProps {
  progress: number; // 0–1
  label?: string;
  showPercent?: boolean;
  color?: string;
  height?: number;
}

export function ProgressBar({
  progress,
  label,
  showPercent = true,
  color = "#9333ea",
  height = 6,
}: ProgressBarProps) {
  const animatedWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedWidth, {
      toValue: progress,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [progress, animatedWidth]);

  const widthPercent = animatedWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View>
      {(label || showPercent) && (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 6,
          }}
        >
          {label && (
            <Text style={{ color: "#A3A3A3", fontSize: 13 }}>{label}</Text>
          )}
          {showPercent && (
            <Text style={{ color: color, fontSize: 13, fontWeight: "600" }}>
              {Math.round(progress * 100)}%
            </Text>
          )}
        </View>
      )}
      <View
        style={{
          height,
          backgroundColor: "#252525",
          borderRadius: height / 2,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            height: "100%",
            width: widthPercent,
            backgroundColor: color,
            borderRadius: height / 2,
          }}
        />
      </View>
    </View>
  );
}
