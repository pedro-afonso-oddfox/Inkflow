/**
 * LANGUAGE SETTINGS SCREEN
 *
 * Lets users switch the app language between English and Portuguese.
 * The preference is applied immediately via i18n.changeLanguage().
 *
 * Note: We store the user's selection in Firestore under
 * `preferences.language` so it persists across devices. On cold start,
 * the i18n config reads the device locale as default; this screen lets
 * the user override it.
 */

import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { changeLanguage, SupportedLang } from "@config/i18n";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateArtistProfile } from "@services/firebase/firestore";
import { colors, spacing, radii, typography } from "@theme";

interface LangOption {
  code: SupportedLang;
  nativeName: string;
  englishNameKey: string;
  flag: string;
}

const LANGUAGES: LangOption[] = [
  { code: "en", nativeName: "English",   englishNameKey: "language.english",    flag: "🇬🇧" },
  { code: "pt", nativeName: "Português", englishNameKey: "language.portuguese", flag: "🇵🇹" },
];

export default function LanguageScreen() {
  const { t, i18n } = useTranslation();
  const artist = useAuthStore(selectArtistProfile);
  const [saving, setSaving] = useState(false);

  const currentCode = (i18n.language?.split("-")[0] ?? "en") as SupportedLang;

  async function handleSelect(code: SupportedLang) {
    if (code === currentCode) return;
    setSaving(true);
    try {
      await changeLanguage(code);
      // Persist to Firestore so the setting survives reinstalls
      if (artist) {
        await updateArtistProfile(artist.id, { "preferences.language": code } as any);
      }
    } catch {
      Alert.alert(t("common.error"), t("artistSettings.language.saveError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBase }}>
      {/* Header */}
      <View style={{
        flexDirection: "row", alignItems: "center",
        paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
        borderBottomWidth: 1, borderBottomColor: colors.bgBorder,
      }}>
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginRight: spacing.md }}>
          <Text style={{ color: colors.textSecondary, fontSize: typography.md }}>← {t("common.back")}</Text>
        </TouchableOpacity>
        <Text style={{ color: colors.textPrimary, fontSize: typography.xl, fontWeight: typography.bold }}>
          {t("language.title")}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          {LANGUAGES.map((lang) => {
            const selected = lang.code === currentCode;
            return (
              <TouchableOpacity
                key={lang.code}
                testID={`language-option-${lang.code}`}
                onPress={() => handleSelect(lang.code)}
                disabled={saving}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${lang.nativeName}, ${t(lang.englishNameKey)}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: selected ? colors.bgCardElevated : colors.bgCard,
                  borderRadius: radii.lg,
                  padding: spacing.lg,
                  borderWidth: selected ? 1.5 : 0,
                  borderColor: selected ? colors.accentLine : "transparent",
                }}
              >
                <Text style={{ fontSize: 28, marginRight: spacing.md }}>{lang.flag}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{
                    color: colors.textPrimary,
                    fontSize: typography.md,
                    fontWeight: typography.semibold,
                  }}>
                    {lang.nativeName}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: typography.sm }}>
                    {t(lang.englishNameKey)}
                  </Text>
                </View>
                {selected && (
                  <Text style={{ color: colors.accent, fontSize: 18 }}>✓</Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={{
          color: colors.textTertiary, fontSize: typography.sm,
          marginTop: spacing.xl, textAlign: "center",
        }}>
          {t("artistSettings.language.changesImmediately")}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
