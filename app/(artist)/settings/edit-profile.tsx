/**
 * EDIT PROFILE SCREEN
 *
 * Lets an artist update their bio, styles, price range, and social handles.
 * Uses react-hook-form + zod — the same pattern as registration so
 * validations stay consistent with Firestore security rules.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Input, Button, Badge } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateArtistProfile } from "@services/firebase/firestore";
import { TattooStyle } from "@/types/models";
import { useTranslation } from "react-i18next";

// ─── Schema ────────────────────────────────────────────────────────────────────
// maxLength values mirror the Firestore security rules
// Messages are i18n keys, translated at display.

const schema = z.object({
  displayName: z
    .string()
    .min(2, "artistSettings.editProfile.nameMin")
    .max(100, "artistSettings.editProfile.nameMax"),
  bio: z.string().max(500, "artistSettings.editProfile.bioMax").optional(),
  priceRangeMin: z
    .string()
    .regex(/^\d*$/, "artistSettings.editProfile.mustBeNumber")
    .optional(),
  priceRangeMax: z
    .string()
    .regex(/^\d*$/, "artistSettings.editProfile.mustBeNumber")
    .optional(),
  instagramHandle: z.string().max(60, "artistSettings.tooLong").optional(),
  tiktokHandle: z.string().max(60, "artistSettings.tooLong").optional(),
  websiteUrl: z
    .string()
    .max(200, "artistSettings.tooLong")
    .refine(
      (v) => !v || v.startsWith("http://") || v.startsWith("https://"),
      "artistSettings.editProfile.urlScheme"
    )
    .optional(),
});

type FormData = z.infer<typeof schema>;

const ALL_STYLES = Object.values(TattooStyle);

// ─── Screen ────────────────────────────────────────────────────────────────────

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const tErr = (m?: string) => (m ? t(m) : undefined);
  const artist = useAuthStore(selectArtistProfile);
  const { setUser, user } = useAuthStore();
  const [selectedStyles, setSelectedStyles] = useState<TattooStyle[]>(
    artist?.styles ?? []
  );
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
    watch,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      displayName: artist?.displayName ?? "",
      bio: artist?.bio ?? "",
      priceRangeMin: artist?.priceRangeMin ? String(artist.priceRangeMin) : "",
      priceRangeMax: artist?.priceRangeMax ? String(artist.priceRangeMax) : "",
      instagramHandle: artist?.instagramHandle ?? "",
      tiktokHandle: artist?.tiktokHandle ?? "",
      websiteUrl: artist?.websiteUrl ?? "",
    },
  });

  const bioValue = watch("bio") ?? "";

  const toggleStyle = (style: TattooStyle) => {
    setSelectedStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
  };

  const onSubmit = async (data: FormData) => {
    if (!artist) return;
    setIsSaving(true);
    try {
      const updates = {
        displayName: data.displayName,
        bio: data.bio ?? "",
        styles: selectedStyles,
        priceRangeMin: data.priceRangeMin ? Number(data.priceRangeMin) : 0,
        priceRangeMax: data.priceRangeMax ? Number(data.priceRangeMax) : 0,
        instagramHandle: data.instagramHandle || null,
        tiktokHandle: data.tiktokHandle || null,
        websiteUrl: data.websiteUrl || null,
      };

      await updateArtistProfile(artist.id, updates);

      // Reflect changes in Zustand immediately so every screen sees the new values
      if (user) setUser({ ...user, ...updates } as typeof user);

      router.back();
    } catch (err: any) {
      Alert.alert(t("artistSettings.saveFailed"), err.message ?? t("artistSettings.editProfile.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  if (!artist) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          testID="edit-profile-scroll"
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
            <TouchableOpacity accessibilityRole="button" onPress={() => router.back()}>
              <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
            </TouchableOpacity>
            <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>{t("artistSettings.editProfile.title")}</Text>
            <View style={{ width: 60 }} />
          </View>

          {/* Display name */}
          <Controller
            control={control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("artistSettings.editProfile.displayName")}
                placeholder={t("artistSettings.editProfile.displayNamePlaceholder")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={tErr(errors.displayName?.message)}
                maxLength={100}
              />
            )}
          />

          {/* Bio */}
          <Controller
            control={control}
            name="bio"
            render={({ field: { onChange, onBlur, value } }) => (
              <>
                <Input
                  testID="edit-bio"
                  label={t("artistSettings.editProfile.bio")}
                  placeholder={t("artistSettings.editProfile.bioPlaceholder")}
                  multiline
                  numberOfLines={4}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={tErr(errors.bio?.message)}
                  maxLength={500}
                  style={{ height: 100, textAlignVertical: "top" }}
                />
                <Text style={{ color: "#8A8378", fontSize: 11, textAlign: "right", marginTop: -8, marginBottom: 8 }}>
                  {bioValue.length}/500
                </Text>
              </>
            )}
          />

          {/* Tattoo styles */}
          <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            {t("artistSettings.editProfile.yourStyles")}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
            {ALL_STYLES.map((style) => {
              const isSelected = selectedStyles.includes(style);
              return (
                <TouchableOpacity accessibilityRole="button"
                  key={style}
                  onPress={() => toggleStyle(style)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 20,
                    borderWidth: 1.5,
                    borderColor: isSelected ? "#E8553F" : "#34302B",
                    backgroundColor: isSelected ? "#3A1D17" : "transparent",
                  }}
                >
                  <Text style={{ color: isSelected ? "#F2A595" : "#A39C90", fontSize: 13, fontWeight: "600" }}>
                    {t(`styleNames.${style}`)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Price range */}
          <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            {t("artistSettings.editProfile.priceRange", { currency: artist.currency })}
          </Text>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 24 }}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="priceRangeMin"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("artistSettings.editProfile.from")}
                    placeholder={t("artistSettings.editProfile.fromPlaceholder")}
                    keyboardType="numeric"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={tErr(errors.priceRangeMin?.message)}
                  />
                )}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="priceRangeMax"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("artistSettings.editProfile.to")}
                    placeholder={t("artistSettings.editProfile.toPlaceholder")}
                    keyboardType="numeric"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={tErr(errors.priceRangeMax?.message)}
                  />
                )}
              />
            </View>
          </View>

          {/* Social handles */}
          <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            {t("artistSettings.editProfile.socialWeb")}
          </Text>
          <Controller
            control={control}
            name="instagramHandle"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("artistSettings.editProfile.instagram")}
                placeholder={t("artistSettings.editProfile.handlePlaceholder")}
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={tErr(errors.instagramHandle?.message)}
                maxLength={60}
              />
            )}
          />
          <Controller
            control={control}
            name="tiktokHandle"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("artistSettings.editProfile.tiktok")}
                placeholder={t("artistSettings.editProfile.handlePlaceholder")}
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={tErr(errors.tiktokHandle?.message)}
                maxLength={60}
              />
            )}
          />
          <Controller
            control={control}
            name="websiteUrl"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("artistSettings.editProfile.website")}
                placeholder={t("artistSettings.editProfile.websitePlaceholder")}
                autoCapitalize="none"
                keyboardType="url"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={tErr(errors.websiteUrl?.message)}
                maxLength={200}
              />
            )}
          />

          <Button
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSaving}
            onPress={handleSubmit(onSubmit)}
            style={{ marginTop: 8 }}
          >
            {t("artistSettings.editProfile.save")}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
