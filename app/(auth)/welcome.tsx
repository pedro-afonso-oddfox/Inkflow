/**
 * WELCOME SCREEN
 *
 * 📚 LESSON: The onboarding/landing screen shown to new users.
 * It introduces the app and gives users two paths:
 * - "I'm a Tattoo Artist" → artist registration
 * - "Find an Artist" → browse public explore (or register as client)
 *
 * We use a simple ScrollView with 3 "slides" to explain the app's value.
 * In a more polished version, you'd use a PagerView for swipeable onboarding.
 */

import React, { useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@components/ui";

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

export default function WelcomeScreen() {
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setActiveIndex(index);
  };

  const goToNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      scrollRef.current?.scrollTo({
        x: (activeIndex + 1) * SCREEN_WIDTH,
        animated: true,
      });
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      {/* Slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        style={{ flex: 1 }}
      >
        {SLIDES.map((slide, index) => (
          <View
            key={index}
            style={{
              width: SCREEN_WIDTH,
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              padding: 40,
            }}
          >
            {/* Decorative background circle */}
            <View
              style={{
                position: "absolute",
                width: 300,
                height: 300,
                borderRadius: 150,
                backgroundColor: "#9333ea",
                opacity: 0.05,
                top: "20%",
              }}
            />

            <Text style={{ fontSize: 80, marginBottom: 32 }}>{slide.emoji}</Text>
            <Text
              style={{
                color: "#FAFAFA",
                fontSize: 32,
                fontWeight: "800",
                textAlign: "center",
                lineHeight: 38,
                marginBottom: 16,
              }}
            >
              {slide.title}
            </Text>
            <Text
              style={{
                color: "#A3A3A3",
                fontSize: 16,
                textAlign: "center",
                lineHeight: 24,
              }}
            >
              {slide.subtitle}
            </Text>
          </View>
        ))}
      </ScrollView>

      {/* Pagination dots */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: 8,
          marginBottom: 32,
        }}
      >
        {SLIDES.map((_, i) => (
          <View
            key={i}
            style={{
              width: i === activeIndex ? 24 : 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: i === activeIndex ? "#9333ea" : "#2E2E2E",
            }}
          />
        ))}
      </View>

      {/* CTA Buttons */}
      <View style={{ paddingHorizontal: 24, paddingBottom: 32, gap: 12 }}>
        {activeIndex < SLIDES.length - 1 ? (
          <>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => router.push("/(auth)/register-artist")}
            >
              I'm a Tattoo Artist
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onPress={goToNext}
            >
              Next →
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => router.push("/(auth)/register-artist")}
            >
              I'm a Tattoo Artist
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onPress={() => router.push("/(auth)/register-client")}
            >
              I'm Looking for an Artist
            </Button>
            <TouchableOpacity
              onPress={() => router.push("/(auth)/login")}
              style={{ alignItems: "center", paddingVertical: 8 }}
            >
              <Text style={{ color: "#A3A3A3", fontSize: 14 }}>
                Already have an account? <Text style={{ color: "#9333ea" }}>Log in</Text>
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.replace("/(public)/explore")}
              style={{ alignItems: "center", paddingVertical: 4 }}
            >
              <Text style={{ color: "#525252", fontSize: 14 }}>
                Just browsing →
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
