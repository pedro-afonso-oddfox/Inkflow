/**
 * CLIENT EDIT PROFILE SCREEN
 * Lets clients update their display name and phone number.
 */

import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, Alert,
  KeyboardAvoidingView, Platform, ScrollView,
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Input, Button } from "@components/ui";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { updateClientProfile } from "@services/firebase/firestore";
import { useTranslation } from "react-i18next";

const schema = z.object({
  displayName: z
    .string()
    .min(2, "clientProfile.validation.nameMin")
    .max(100, "clientProfile.validation.nameMax"),
  phone: z
    .string()
    .max(20, "clientProfile.validation.phoneMax")
    .optional(),
});

// Validation messages are i18n keys, translated where errors are shown.
type FormData = z.infer<typeof schema>;

export default function ClientEditProfileScreen() {
  const { t } = useTranslation();
  const client = useAuthStore(selectClientProfile);
  const { setUser, user } = useAuthStore();
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      displayName: client?.displayName ?? "",
      phone: client?.phone ?? "",
    },
  });

  const onSubmit = async (data: FormData) => {
    if (!client) return;
    setIsSaving(true);
    try {
      const updates = {
        displayName: data.displayName,
        phone: data.phone || null,
      };
      await updateClientProfile(client.id, updates);
      if (user) setUser({ ...user, ...updates } as typeof user);
      router.back();
    } catch (err: any) {
      Alert.alert(t("clientProfile.saveFailedTitle"), err.message ?? t("clientProfile.saveProfileError"));
    } finally {
      setIsSaving(false);
    }
  };

  if (!client) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
            <TouchableOpacity accessibilityRole="button" onPress={() => router.back()}>
              <Text style={{ color: "#F07A66", fontSize: 16 }}>{t("clientProfile.back")}</Text>
            </TouchableOpacity>
            <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>{t("clientProfile.editTitle")}</Text>
            <View style={{ width: 60 }} />
          </View>

          <Controller
            control={control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="edit-display-name"
                label={t("clientProfile.displayName")}
                placeholder={t("clientProfile.namePlaceholder")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.displayName?.message ? t(errors.displayName.message) : undefined}
                maxLength={100}
              />
            )}
          />

          <Controller
            control={control}
            name="phone"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("clientProfile.phoneOptional")}
                placeholder={t("clientProfile.phonePlaceholder")}
                keyboardType="phone-pad"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.phone?.message ? t(errors.phone.message) : undefined}
                maxLength={20}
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
            {t("clientProfile.saveChanges")}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
