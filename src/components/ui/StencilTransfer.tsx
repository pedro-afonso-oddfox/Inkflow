/**
 * Welcome moment: the wordmark goes on like a real tattoo stencil. A sheet of
 * transfer paper lies on skin, peels away leaving the purple stencil line,
 * then black ink fills it in from left to right. Static (finished) when the
 * system asks for reduced motion.
 */

import React, { useEffect, useRef, useState } from "react";
import { View, Text, Animated, Easing, AccessibilityInfo } from "react-native";
import { fonts } from "@theme";

const SKIN = "#C69477";
const STENCIL = "#4B3FA0";
const INK = "#121110";

export function StencilTransfer({ width, height, word = "INKFLOW" }: { width: number; height: number; word?: string }) {
  const peel = useRef(new Animated.Value(0)).current;
  const ink = useRef(new Animated.Value(0)).current;
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (cancelled) return;
      if (r) { setReduced(true); peel.setValue(1); ink.setValue(1); return; }
      Animated.sequence([
        Animated.delay(450),
        Animated.timing(peel, { toValue: 1, duration: 750, easing: Easing.in(Easing.cubic), useNativeDriver: false }),
        Animated.delay(150),
        Animated.timing(ink, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]).start();
    }).catch(() => { peel.setValue(1); ink.setValue(1); });
    return () => { cancelled = true; };
  }, [peel, ink]);

  const fontSize = Math.min(width / 4.3, 92);
  const word$ = (color: string, extra: object = {}) => (
    <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: fonts.display, fontSize, letterSpacing: 2, color, ...extra }}>{word}</Text>
    </View>
  );

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={word}
      style={{ width, height, borderRadius: 28, overflow: "hidden", backgroundColor: SKIN }}
    >
      {/* skin light and shade */}
      <View style={{ position: "absolute", width: width * 1.2, height: height * 1.1, borderRadius: width, left: -width * 0.45, top: -height * 0.55, backgroundColor: "rgba(255,236,220,0.16)" }} />
      <View style={{ position: "absolute", width: width * 1.3, height: height * 1.2, borderRadius: width, right: -width * 0.6, bottom: -height * 0.75, backgroundColor: "rgba(90,45,25,0.18)" }} />

      {/* purple stencil line left on the skin (slightly smudged: two passes) */}
      <View style={{ position: "absolute", left: 0, top: 0 }}>{word$(STENCIL, { opacity: 0.55 })}</View>
      <View style={{ position: "absolute", left: 1.5, top: 1 }}>{word$(STENCIL, { opacity: 0.35 })}</View>

      {/* black ink, revealed left to right */}
      <Animated.View
        style={{
          position: "absolute", left: 0, top: 0, height, overflow: "hidden",
          width: ink.interpolate({ inputRange: [0, 1], outputRange: [0, width] }),
        }}
      >
        {word$(INK)}
      </Animated.View>

      {/* the needle's position while inking */}
      {!reduced && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute", top: height / 2 - fontSize * 0.55, width: 2, height: fontSize * 1.1, backgroundColor: "rgba(18,17,16,0.55)",
            left: ink.interpolate({ inputRange: [0, 1], outputRange: [0, width] }),
            opacity: ink.interpolate({ inputRange: [0, 0.02, 0.97, 1], outputRange: [0, 1, 1, 0] }),
          }}
        />
      )}

      {/* transfer paper, peeling off to the right */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute", left: width * 0.06, top: height * 0.14, width: width * 0.88, height: height * 0.72,
          backgroundColor: "rgba(246,242,234,0.78)", borderRadius: 4,
          shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
          opacity: peel.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 0.6, 0] }),
          transform: [
            { translateX: peel.interpolate({ inputRange: [0, 1], outputRange: [0, width * 0.9] }) },
            { rotate: peel.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "9deg"] }) },
          ],
        }}
      />
    </View>
  );
}
