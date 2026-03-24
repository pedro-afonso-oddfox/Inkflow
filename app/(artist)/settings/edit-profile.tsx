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
import { TATTOO_STYLE_LABELS } from "@utils/constants";

// ─── Schema ────────────────────────────────────────────────────────────────────
// maxLength values mirror the Firestore security rules

const schema = z.object({
  displayName: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be under 100 characters"),
  bio: z.string().max(500, "Bio must be under 500 characters").optional(),
  priceRangeMin: z
    .string()
    .regex(/^\d*$/, "Must be a number")
    .optional(),
  priceRangeMax: z
    .string()
    .regex(/^\d*$/, "Must be a number")
    .optional(),
  instagramHandle: z.string().max(60, "Too long").optional(),
  tiktokHandle: z.string().max(60, "Too long").optional(),
  websiteUrl: z
    .string()
    .max(200, "Too long")
    .refine(
      (v) => !v || v.startsWith("http://") || v.startsWith("https://"),
      "URL must start with http:// or https://"
    )
    .optional(),
});

type FormData = z.infer<typeof schema>;

const ALL_STYLES = Object.values(TattooStyle);

// ─── Screen ────────────────────────────────────────────────────────────────────

export default function EditProfileScreen() {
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
      Alert.alert("Save failed", err.message ?? "Could not save profile. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!artist) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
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
            <TouchableOpacity onPress={() => router.back()}>
              <Text style={{ color: "#9333ea", fontSize: 16 }}>← Back</Text>
            </TouchableOpacity>
            <Text style={{ color: "#FAFAFA", fontSize: 18, fontWeight: "800" }}>Edit Profile</Text>
            <View style={{ width: 60 }} />
          </View>

          {/* Display name */}
          <Controller
            control={control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Artist / Studio Name"
                placeholder="e.g. Ink by Mario"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.displayName?.message}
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
                  label="Bio"
                  placeholder="Tell clients about your style and background..."
                  multiline
                  numberOfLines={4}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.bio?.message}
                  maxLength={500}
                  style={{ height: 100, textAlignVertical: "top" }}
                />
                <Text style={{ color: "#525252", fontSize: 11, textAlign: "right", marginTop: -8, marginBottom: 8 }}>
                  {bioValue.length}/500
                </Text>
              </>
            )}
          />

          {/* Tattoo styles */}
          <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            Your Styles
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
            {ALL_STYLES.map((style) => {
              const isSelected = selectedStyles.includes(style);
              return (
                <TouchableOpacity
                  key={style}
                  onPress={() => toggleStyle(style)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 20,
                    borderWidth: 1.5,
                    borderColor: isSelected ? "#9333ea" : "#2E2E2E",
                    backgroundColor: isSelected ? "#2e1065" : "transparent",
                  }}
                >
                  <Text style={{ color: isSelected ? "#c084fc" : "#A3A3A3", fontSize: 13, fontWeight: "600" }}>
                    {TATTOO_STYLE_LABELS[style]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Price range */}
          <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            Price Range ({artist.currency})
          </Text>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 24 }}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="priceRangeMin"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="From"
                    placeholder="e.g. 150"
                    keyboardType="numeric"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.priceRangeMin?.message}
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
                    label="To"
                    placeholder="e.g. 800"
                    keyboardType="numeric"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.priceRangeMax?.message}
                  />
                )}
              />
            </View>
          </View>

          {/* Social handles */}
          <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            Social & Web
          </Text>
          <Controller
            control={control}
            name="instagramHandle"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Instagram handle"
                placeholder="@yourhandle"
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.instagramHandle?.message}
                maxLength={60}
              />
            )}
          />
          <Controller
            control={control}
            name="tiktokHandle"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="TikTok handle"
                placeholder="@yourhandle"
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.tiktokHandle?.message}
                maxLength={60}
              />
            )}
          />
          <Controller
            control={control}
            name="websiteUrl"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Website"
                placeholder="https://yourstudio.com"
                autoCapitalize="none"
                keyboardType="url"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.websiteUrl?.message}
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
            Save Changes
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
