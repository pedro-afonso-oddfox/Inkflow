/**
 * CLIENT REGISTRATION SCREEN
 *
 * 📚 LESSON: Client registration is simpler than artist registration —
 * we only need name, email, and password. The client can fill in their
 * preferred styles and other preferences later from their profile screen.
 *
 * After registration the user lands in the client tab group
 * (/(client)/appointments) where they can immediately browse and book.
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
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input, Checkbox } from "@components/ui";
import { registerClient } from "@services/firebase/auth";
import { useAuthStore } from "@stores/authStore";
import { openLegal } from "@utils/legal";

const makeSchema = (t: TFunction) =>
  z
    .object({
      displayName: z.string().min(2, t("signup.nameMin")),
      email: z.string().email(t("signup.invalidEmail")),
      password: z.string().min(8, t("signup.passwordMin")),
      confirmPassword: z.string(),
      // Inkflow is 18+ (tattoo services). Stored as ageConfirmedAt on the profile.
      ageConfirmed: z.boolean().refine((v) => v, t("signup.ageRequired")),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t("signup.passwordMismatch"),
      path: ["confirmPassword"],
    });

type FormData = z.infer<ReturnType<typeof makeSchema>>;

export default function RegisterClientScreen() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const { setUser } = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(makeSchema(t)),
    defaultValues: { displayName: "", email: "", password: "", confirmPassword: "", ageConfirmed: false },
  });

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      const profile = await registerClient(data.email, data.password, data.displayName);
      setUser(profile);
      router.replace("/(client)/appointments");
    } catch (err: any) {
      const msg =
        err.code === "app/role-already-exists"
          ? err.message
          : err.code === "auth/weak-password"
            ? t("signup.weakPassword")
            : err.code === "auth/network-request-failed"
              ? t("signup.networkError")
              : err.message ?? t("signup.failedGeneric");
      Alert.alert(t("signup.failedTitle"), msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          testID="registration-scroll"
          contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back */}
          <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginBottom: 32 }}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
          </TouchableOpacity>

          {/* Header */}
          <Text style={{ fontSize: 60, marginBottom: 16 }}>🎨</Text>
          <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 28, fontWeight: "800", marginBottom: 8 }}>
            {t("signup.client.title")}
          </Text>
          <Text style={{ color: "#A39C90", fontSize: 15, lineHeight: 22, marginBottom: 32 }}>
            {t("signup.client.subtitle")}
          </Text>

          {/* Form */}
          <Controller
            control={control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="reg-name"
                label={t("signup.client.nameLabel")}
                placeholder={t("signup.client.namePlaceholder")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.displayName?.message}
                autoCapitalize="words"
              />
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="reg-email"
                label={t("auth.email")}
                placeholder="you@example.com"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.email?.message}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="reg-password"
                label={t("auth.password")}
                placeholder={t("signup.passwordPlaceholder")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
                secureTextEntry
              />
            )}
          />

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="reg-confirm-password"
                label={t("signup.confirmPassword")}
                placeholder={t("signup.confirmPasswordPlaceholder")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.confirmPassword?.message}
                secureTextEntry
              />
            )}
          />

          <Controller
            control={control}
            name="ageConfirmed"
            render={({ field: { onChange, value } }) => (
              <Checkbox
                testID="reg-age-confirm"
                label={t("signup.ageConfirm")}
                checked={value}
                onChange={onChange}
                error={errors.ageConfirmed?.message}
              />
            )}
          />

          <Button
            testID="reg-submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
            onPress={handleSubmit(onSubmit)}
            style={{ marginTop: 8 }}
          >
            {t("signup.client.submit")}
          </Button>

          {/* Terms note */}
          <Text style={{ color: "#8A8378", fontSize: 12, textAlign: "center", marginTop: 16, lineHeight: 18 }}>
            {t("signup.termsPrefix")}{" "}
            <Text testID="terms-link" style={{ color: "#A39C90", textDecorationLine: "underline" }} onPress={() => openLegal("terms")}>
              {t("signup.termsLink")}
            </Text>{" "}
            {t("signup.termsAnd")}{" "}
            <Text testID="privacy-link" style={{ color: "#A39C90", textDecorationLine: "underline" }} onPress={() => openLegal("privacy")}>
              {t("signup.privacyLink")}
            </Text>
            .
          </Text>

          {/* Login link */}
          <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 24, gap: 4 }}>
            <Text style={{ color: "#A39C90", fontSize: 14 }}>{t("auth.alreadyHaveAccount")}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => router.push("/(auth)/login")}>
              <Text style={{ color: "#F07A66", fontSize: 14, fontWeight: "700" }}>{t("auth.login")}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
