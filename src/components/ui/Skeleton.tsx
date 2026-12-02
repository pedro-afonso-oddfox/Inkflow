/**
 * SKELETON LOADER COMPONENT
 *
 * 📚 LESSON: Skeletons are animated placeholders shown while data is loading.
 * They're much better UX than spinners because they show the shape of the
 * content that's coming, so the layout doesn't jump when data arrives.
 *
 * We use React Native's Animated API for the shimmer effect.
 * useEffect + Animated.loop creates an infinite animation that runs once
 * the component mounts.
 */

import React, { useEffect, useRef } from "react";
import { View, Animated, ViewStyle } from "react-native";

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({
  width = "100%",
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  // useRef persists the Animated.Value across re-renders without triggering them
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Animated.loop repeats the animation indefinitely, so it must be
    // stopped on unmount or it keeps the UI thread busy for nothing.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true, // runs on the UI thread for better performance
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmerAnim]);

  // Interpolate opacity from 0.3 → 0.7 → 0.3 (the shimmer pulse)
  const opacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: "#34302B",
          opacity,
        },
        style,
      ]}
    />
  );
}

// ─── Preset skeleton layouts ──────────────────────────────────────────────────

export function ArtistCardSkeleton() {
  return (
    <View
      style={{
        backgroundColor: "#1C1A18",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#34302B",
        overflow: "hidden",
        marginBottom: 12,
      }}
    >
      <Skeleton height={200} borderRadius={0} />
      <View style={{ padding: 16 }}>
        <Skeleton height={18} width="60%" style={{ marginBottom: 8 }} />
        <Skeleton height={13} width="40%" style={{ marginBottom: 12 }} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Skeleton height={24} width={80} borderRadius={6} />
          <Skeleton height={24} width={70} borderRadius={6} />
        </View>
      </View>
    </View>
  );
}

export function SlotCardSkeleton() {
  return (
    <View
      style={{
        backgroundColor: "#1C1A18",
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: "#34302B",
        marginBottom: 10,
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      <Skeleton width={48} height={48} borderRadius={10} style={{ marginRight: 12 }} />
      <View style={{ flex: 1 }}>
        <Skeleton height={15} width="50%" style={{ marginBottom: 6 }} />
        <Skeleton height={12} width="35%" />
      </View>
      <Skeleton height={28} width={80} borderRadius={8} />
    </View>
  );
}
