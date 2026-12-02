/**
 * ARTIST REGISTRATION SCREEN
 *
 * 📚 LESSON: Multi-step forms.
 * Long forms are overwhelming — breaking them into steps improves completion rates.
 * We use a local `step` state to track which step the user is on.
 * Only step 1's data is validated before moving to step 2.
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
import { Button, Input, Badge, Checkbox } from "@components/ui";
import { registerArtist } from "@services/firebase/auth";
import { useAuthStore } from "@stores/authStore";
import { TattooStyle, UserRole } from "@/types/models";
import { openLegal } from "@utils/legal";

// ─── Validation Schema ─────────────────────────────────────────────────────────

const makeRegisterSchema = (t: TFunction) =>
  z
    .object({
      displayName: z.string().min(2, t("signup.nameMin")),
      email: z.string().email(t("signup.invalidEmail")),
      password: z.string().min(8, t("signup.passwordMin")),
      confirmPassword: z.string(),
      baseCity: z.string().min(2, t("signup.cityRequired")),
      baseCountry: z.string().min(2, t("signup.countryRequired")),
      // Inkflow is 18+ (tattoo services). Stored as ageConfirmedAt on the profile.
      ageConfirmed: z.boolean().refine((v) => v, t("signup.ageRequired")),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t("signup.passwordMismatch"),
      path: ["confirmPassword"],
    });

type RegisterFormData = z.infer<ReturnType<typeof makeRegisterSchema>>;

const ALL_STYLES = Object.values(TattooStyle);

export default function RegisterArtistScreen() {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [selectedStyles, setSelectedStyles] = useState<TattooStyle[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { setUser } = useAuthStore();

  const {
    control,
    handleSubmit,
    trigger,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(makeRegisterSchema(t)),
    shouldUnregister: false, // Keep field values even when Controller unmounts (for multi-step forms)
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
      baseCity: "",
      baseCountry: "",
      ageConfirmed: false,
    },
  });

  const handleNextStep = async () => {
    const isValid = await trigger([
      "displayName",
      "email",
      "password",
      "confirmPassword",
    ]);
    if (isValid) setStep(2);
  };

  const toggleStyle = (style: TattooStyle) => {
    setSelectedStyles((prev) =>
      prev.includes(style)
        ? prev.filter((s) => s !== style)
        : [...prev, style]
    );
  };

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true);
    try {
      const profile = await registerArtist(
        data.email,
        data.password,
        data.displayName,
        data.baseCity,
        data.baseCountry
      );

      if (selectedStyles.length > 0) {
        const { updateArtistProfile } = await import("@services/firebase/firestore");
        await updateArtistProfile(profile.id, { styles: selectedStyles });
      }

      setUser({ ...profile, styles: selectedStyles });
      router.replace("/(artist)/dashboard");
    } catch (error: any) {
      const errorMsg = error.message ?? error.code ?? t("signup.unknownError");
      const message =
        error.code === "app/role-already-exists"
          ? error.message
          : error.code === "auth/weak-password"
            ? t("signup.weakPassword")
            : error.code === "auth/network-request-failed"
              ? t("signup.networkError")
              : error.code === "auth/invalid-email"
                ? t("signup.invalidEmailError")
                : error.code === "auth/email-already-in-use"
                  ? t("signup.emailInUse")
                  : t("signup.failedWithReason", { reason: errorMsg });
      Alert.alert(t("signup.errorTitle"), message);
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
          contentContainerStyle={{ flexGrow: 1, padding: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <TouchableOpacity accessibilityRole="button"
            onPress={() => (step === 1 ? router.back() : setStep(1))}
            style={{ marginBottom: 32 }}
          >
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
          </TouchableOpacity>

          {/* Step indicator */}
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              marginBottom: 24,
            }}
          >
            {[1, 2].map((s) => (
              <View
                key={s}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: s <= step ? "#C8402B" : "#34302B",
                }}
              />
            ))}
          </View>

          {/* STEP 1 FIELDS - Always rendered, hidden when not needed */}
          {step !== 1 && (
            <View style={{ height: 0, overflow: "hidden" }}>
              <Controller
                control={control}
                name="displayName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("signup.artist.nameLabel")}
                    placeholder={t("signup.artist.namePlaceholder")}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.displayName?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("auth.email")}
                    placeholder="you@studio.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.email?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("auth.password")}
                    placeholder={t("signup.passwordPlaceholder")}
                    isPassword
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.password?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="confirmPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("signup.confirmPassword")}
                    placeholder={t("signup.confirmPasswordPlaceholder")}
                    isPassword
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.confirmPassword?.message}
                  />
                )}
              />
            </View>
          )}

          {step === 1 ? (
            <>
              <Text accessibilityRole="header"
                style={{
                  color: "#EDE6DA",
                  fontSize: 28,
                  fontWeight: "800",
                  marginBottom: 8,
                }}
              >
                {t("signup.artist.title")}
              </Text>
              <Text
                style={{ color: "#A39C90", fontSize: 16, marginBottom: 32 }}
              >
                {t("signup.artist.step1")}
              </Text>

              <Controller
                control={control}
                name="displayName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    testID="reg-display-name"
                    label={t("signup.artist.nameLabel")}
                    placeholder={t("signup.artist.namePlaceholder")}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.displayName?.message}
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
                    placeholder="you@studio.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.email?.message}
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
                    isPassword
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.password?.message}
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
                    isPassword
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.confirmPassword?.message}
                  />
                )}
              />

              <Button
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                style={{ marginTop: 8 }}
                testID="reg-continue"
              >
                {t("signup.continue")}
              </Button>
            </>
          ) : (
            <>
              <Text accessibilityRole="header"
                style={{
                  color: "#EDE6DA",
                  fontSize: 28,
                  fontWeight: "800",
                  marginBottom: 8,
                }}
              >
                {t("signup.artist.workTitle")}
              </Text>
              <Text
                style={{ color: "#A39C90", fontSize: 16, marginBottom: 32 }}
              >
                {t("signup.artist.step2")}
              </Text>

              <Controller
                control={control}
                name="baseCity"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    testID="reg-city"
                    label={t("signup.artist.cityLabel")}
                    placeholder={t("signup.artist.cityPlaceholder")}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.baseCity?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="baseCountry"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    testID="reg-country"
                    label={t("signup.artist.countryLabel")}
                    placeholder={t("signup.artist.countryPlaceholder")}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.baseCountry?.message}
                  />
                )}
              />

              {/* Style selection */}
              <Text
                style={{
                  color: "#A39C90",
                  fontSize: 13,
                  fontWeight: "600",
                  marginBottom: 12,
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                }}
              >
                {t("signup.artist.stylesLabel")}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 32,
                }}
              >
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
                      <Text
                        style={{
                          color: isSelected ? "#F2A595" : "#A39C90",
                          fontSize: 13,
                          fontWeight: "600",
                        }}
                      >
                        {t(`styleNames.${style}`)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={{ marginTop: 16 }}>
                <Controller
                  control={control}
                  name="ageConfirmed"
                  render={({ field: { onChange, value } }) => (
                    <Checkbox
                      testID="reg-age-confirm"
                      label={t("signup.ageConfirm")}
                      checked={!!value}
                      onChange={onChange}
                      error={errors.ageConfirmed?.message}
                    />
                  )}
                />
              </View>

              <TouchableOpacity accessibilityRole="button"
                testID="reg-submit"
                onPress={() => handleSubmit(onSubmit)()}
                style={{
                  backgroundColor: "#C8402B",
                  paddingVertical: 16,
                  paddingHorizontal: 32,
                  borderRadius: 14,
                  marginTop: 16,
                  opacity: isLoading ? 0.6 : 1,
                }}
              >
                <Text style={{ color: "#EDE6DA", fontSize: 17, fontWeight: "700", textAlign: "center" }}>
                  {t("signup.artist.submit")} 🎉
                </Text>
              </TouchableOpacity>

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
            </>
          )}

          {/* Sign in link */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              marginTop: 24,
            }}
          >
            <Text style={{ color: "#A39C90", fontSize: 14 }}>
              {t("auth.alreadyHaveAccount")}{" "}
            </Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => router.replace("/(auth)/login")}>
              <Text
                style={{ color: "#F07A66", fontSize: 14, fontWeight: "600" }}
              >
                {t("signup.signIn")}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
