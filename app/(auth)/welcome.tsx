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
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@components/ui";
import { colors, spacing, radii, typography, fonts } from "@theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const SLIDES = [
  {
    emoji: "🖋️",
    titleKey: "onboarding.slide1Title",
    subtitleKey: "onboarding.slide1Subtitle",
  },
  {
    emoji: "📅",
    titleKey: "onboarding.slide2Title",
    subtitleKey: "onboarding.slide2Subtitle",
  },
  {
    emoji: "✈️",
    titleKey: "onboarding.slide3Title",
    subtitleKey: "onboarding.slide3Subtitle",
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
  const { t } = useTranslation();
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
          accessibilityLabel={t("onboarding.skipA11y")}
          style={{ padding: spacing.sm }}
        >
          <Text style={{ color: colors.textTertiary, fontSize: typography.md }}>
            {t("auth.skip")}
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
        accessibilityLabel={t("onboarding.slideA11y", { current: activeIndex + 1, total: SLIDES.length, title: t(currentSlide.titleKey) })}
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
            accessibilityLabel={`${t(slide.titleKey)}. ${t(slide.subtitleKey)}`}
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
              {t(slide.titleKey)}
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
              {t(slide.subtitleKey)}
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
                {t("onboarding.swipeHint")}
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
        accessibilityLabel={t("onboarding.stepA11y", { current: activeIndex + 1, total: SLIDES.length })}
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
          accessibilityLabel={t("onboarding.artistA11y")}
          accessibilityHint={t("onboarding.artistHint")}
        >
          {t("auth.artistCta")}
        </Button>

        <Button
          variant="secondary"
          size="lg"
          fullWidth
          onPress={() => router.push("/(auth)/login?role=client")}
          accessibilityLabel={t("onboarding.clientA11y")}
          accessibilityHint={t("onboarding.clientHint")}
        >
          {t("auth.clientCta")}
        </Button>

        <TouchableOpacity
          testID="login-link"
          onPress={() => router.push("/(auth)/login")}
          style={{ alignItems: "center", paddingVertical: spacing.sm }}
          accessibilityRole="link"
          accessibilityLabel={t("onboarding.loginA11y")}
        >
          <Text style={{ color: colors.textSecondary, fontSize: typography.md }}>
            {t("auth.alreadyHaveAccount")}{" "}
            <Text style={{ color: colors.accent }}>{t("auth.login")}</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.replace("/(public)/explore")}
          style={{ alignItems: "center", paddingVertical: spacing.xs }}
          accessibilityRole="button"
          accessibilityLabel={t("onboarding.justBrowsingA11y")}
        >
          <Text style={{ color: colors.textTertiary, fontSize: typography.md }}>
            {t("auth.justBrowsing")}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
