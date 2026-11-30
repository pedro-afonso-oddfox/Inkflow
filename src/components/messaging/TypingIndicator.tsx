/**
 * TYPING INDICATOR
 *
 * Animated "..." bubble that appears when the other party is typing.
 * Three dots pulse in sequence using React Native's Animated API.
 */

import React, { useEffect, useRef } from "react";
import { View, Animated, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";

interface Props {
  visible: boolean;
}

function Dot({ delay }: { delay: number }) {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 300, useNativeDriver: true }),
        Animated.delay(600 - delay), // keep loop period constant regardless of delay
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity, delay]);

  return <Animated.View style={[styles.dot, { opacity }]} />;
}

export function TypingIndicator({ visible }: Props) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <View
      testID="typing-indicator"
      style={styles.container}
      accessible
      accessibilityLabel={t("ui.typing")}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.bubble}>
        <Dot delay={0} />
        <Dot delay={200} />
        <Dot delay={400} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  bubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#1C1A18",
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: "#34302B",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#A39C90",
  },
});
