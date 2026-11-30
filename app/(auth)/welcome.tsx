/**
 * WELCOME SCREEN
 *
 * 📚 LESSON: The onboarding/landing screen shown to new users.
 * It introduces the app and gives users two paths:
 * - "I'm a Tattoo Artist" → artist registration/login
 * - "Find an Artist" → browse or register as client
 *
 * UX improvements:
 * - Animated pagination dots (smooth width + opacity transition)
 * - Slide counter announced to screen readers on change
 * - All interactive elements have accessibilityRole + accessibilityLabel
 * - Decorative elements are hidden from screen readers (accessible={false})
 * - "Skip" button in top-right jumps straight to explore
 */

import React, { useRef, useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  Animated,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@components/ui";
import { colors, spacing, radii, typography, fonts } from "@theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const SLIDES = [
  {
    emoji: "🖋️",
    title: "Your Tattoo Studio,\nIn Your Pocket",
    subtitle:
      "Manage appointments, showcase your art, and grow your client base — all from one app.",
  },
  {
    emoji: "📅",
    title: "Scheduling Made\nEffortless",
    subtitle:
      "Publish available slots, sync with Google Calendar, and let clients book from anywhere in the world.",
  },
  {
    emoji: "✈️",
    title: "Take Your Art\nEverywhere",
    subtitle:
      "Plan guest spots, share your travel schedule, and fill your books before you even land.",
  },
];

/** A single animated pagination dot that expands when active. */
function PaginationDot({ active }: { active: boolean }) {
  const widthAnim = useRef(new Animated.Value(active ? 24 : 8)).current;
  const opacityAnim = useRef(new Animated.Value(active ? 1 : 0.4)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(widthAnim, {
        toValue: active ? 24 : 8,
        duration: 250,
        useNativeDriver: false, // width is a layout prop
      }),
      Animated.timing(opacityAnim, {
        toValue: active ? 1 : 0.4,
        duration: 250,
        useNativeDriver: false, // must match widthAnim — same Animated.View
      }),
    ]).start();
  }, [active]);

  return (
    <Animated.View
      accessible={false}
      style={{
        width: widthAnim,
        opacity: opacityAnim,
        height: 8,
        borderRadius: radii.full,
        backgroundColor: colors.primary,
      }}
    />
  );
}

export default function WelcomeScreen() {
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setActiveIndex(index);
  };

  const currentSlide = SLIDES[activeIndex];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBase }}>
      {/* Skip button — top right */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.sm,
        }}
      >
        <TouchableOpacity
          testID="skip-button"
          onPress={() => router.replace("/(public)/explore")}
          accessibilityRole="button"
          accessibilityLabel="Skip onboarding and browse artists"
          style={{ padding: spacing.sm }}
        >
          <Text style={{ color: colors.textTertiary, fontSize: typography.md }}>
            Skip
          </Text>
        </TouchableOpacity>
      </View>

      {/* Slides */}
      <ScrollView
        ref={scrollRef}
        testID="onboarding-carousel"
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        style={{ flex: 1 }}
        // Announce slide changes to screen readers
        accessibilityLabel={`Slide ${activeIndex + 1} of ${SLIDES.length}: ${currentSlide.title}`}
      >
        {SLIDES.map((slide, index) => (
          <View
            key={index}
            style={{
              width: SCREEN_WIDTH,
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              padding: spacing.xxxl,
            }}
            // Each slide is accessible as a unit; screen reader announces title + subtitle
            accessible
            accessibilityLabel={`${slide.title}. ${slide.subtitle}`}
          >
            {/* Decorative background circle — hidden from screen readers */}
            <View
              accessible={false}
              importantForAccessibility="no"
              style={{
                position: "absolute",
                width: 300,
                height: 300,
                borderRadius: 150,
                backgroundColor: colors.primary,
                opacity: 0.05,
                top: "20%",
              }}
            />

            <Text
              accessible={false}
              style={{ fontSize: 80, marginBottom: spacing.xxl }}
            >
              {slide.emoji}
            </Text>
            <Text
              accessible={false}
              style={{
                color: colors.textPrimary,
                fontFamily: fonts.display,
                fontSize: typography.display,
                textTransform: "uppercase",
                textAlign: "center",
                lineHeight: 42,
                marginBottom: spacing.lg,
              }}
            >
              {slide.title}
            </Text>
            <Text
              accessible={false}
              style={{
                color: colors.textSecondary,
                fontSize: typography.xl,
                textAlign: "center",
                lineHeight: 24,
              }}
            >
              {slide.subtitle}
            </Text>

            {/* Swipe hint — visible on first slide only */}
            {index === 0 && (
              <Text
                accessible={false}
                style={{
                  color: colors.textTertiary,
                  fontSize: typography.sm,
                  marginTop: spacing.xl,
                  letterSpacing: 0.5,
                }}
              >
                Swipe to explore →
              </Text>
            )}
          </View>
        ))}
      </ScrollView>

      {/* Animated pagination dots */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: spacing.sm,
          marginBottom: spacing.xxl,
        }}
        accessible
        accessibilityLabel={`Step ${activeIndex + 1} of ${SLIDES.length}`}
        accessibilityRole="progressbar"
      >
        {SLIDES.map((_, i) => (
          <PaginationDot key={i} active={i === activeIndex} />
        ))}
      </View>

      {/* CTA Buttons */}
      <View style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md }}>
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => router.push("/(auth)/login?role=artist")}
          accessibilityLabel="I'm a Tattoo Artist — sign up or log in as an artist"
          accessibilityHint="Takes you to the artist sign in page"
        >
          I'm a Tattoo Artist
        </Button>

        <Button
          variant="secondary"
          size="lg"
          fullWidth
          onPress={() => router.push("/(auth)/login?role=client")}
          accessibilityLabel="I'm Looking for an Artist — sign up or log in as a client"
          accessibilityHint="Takes you to the client sign in page"
        >
          I'm Looking for an Artist
        </Button>

        <TouchableOpacity
          testID="login-link"
          onPress={() => router.push("/(auth)/login")}
          style={{ alignItems: "center", paddingVertical: spacing.sm }}
          accessibilityRole="link"
          accessibilityLabel="Already have an account? Log in"
        >
          <Text style={{ color: colors.textSecondary, fontSize: typography.md }}>
            Already have an account?{" "}
            <Text style={{ color: colors.accent }}>Log in</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.replace("/(public)/explore")}
          style={{ alignItems: "center", paddingVertical: spacing.xs }}
          accessibilityRole="button"
          accessibilityLabel="Just browsing — explore artists without an account"
        >
          <Text style={{ color: colors.textTertiary, fontSize: typography.md }}>
            Just browsing →
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
