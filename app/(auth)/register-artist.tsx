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
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input, Badge, Checkbox } from "@components/ui";
import { registerArtist } from "@services/firebase/auth";
import { useAuthStore } from "@stores/authStore";
import { TattooStyle, UserRole } from "@/types/models";
import { TATTOO_STYLE_LABELS } from "@utils/constants";
import { openLegal } from "@utils/legal";

// ─── Validation Schema ─────────────────────────────────────────────────────────

const registerSchema = z
  .object({
    displayName: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Please enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
    baseCity: z.string().min(2, "Please enter your city"),
    baseCountry: z.string().min(2, "Please enter your country"),
    // InkFlow is 18+ (tattoo services). Stored as ageConfirmedAt on the profile.
    ageConfirmed: z.boolean().refine((v) => v, "You must be 18 or older to use InkFlow"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

const ALL_STYLES = Object.values(TattooStyle);

export default function RegisterArtistScreen() {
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
    resolver: zodResolver(registerSchema),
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
      const errorMsg = error.message ?? error.code ?? "Unknown error";
      const message =
        error.code === "app/role-already-exists"
          ? error.message
          : error.code === "auth/weak-password"
            ? "Password is too weak. Use at least 8 characters."
            : error.code === "auth/network-request-failed"
              ? "Network error. Check your connection and try again."
              : error.code === "auth/invalid-email"
                ? "Invalid email address."
                : error.code === "auth/email-already-in-use"
                  ? "Email already in use."
                  : `Registration failed: ${errorMsg}`;
      Alert.alert("Registration Error", message);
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
          <TouchableOpacity
            onPress={() => (step === 1 ? router.back() : setStep(1))}
            style={{ marginBottom: 32 }}
          >
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← Back</Text>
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
                    label="Artist Name / Studio Name"
                    placeholder="e.g. Ink by Mario"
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
                    label="Email"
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
                    label="Password"
                    placeholder="At least 8 characters"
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
                    label="Confirm Password"
                    placeholder="Repeat your password"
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
              <Text
                style={{
                  color: "#EDE6DA",
                  fontSize: 28,
                  fontWeight: "800",
                  marginBottom: 8,
                }}
              >
                Create your artist profile
              </Text>
              <Text
                style={{ color: "#A39C90", fontSize: 16, marginBottom: 32 }}
              >
                Step 1 of 2 — Your account details
              </Text>

              <Controller
                control={control}
                name="displayName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    testID="reg-display-name"
                    label="Artist Name / Studio Name"
                    placeholder="e.g. Ink by Mario"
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
                    label="Email"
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
                    label="Password"
                    placeholder="At least 8 characters"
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
                    label="Confirm Password"
                    placeholder="Repeat your password"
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
                Continue
              </Button>
            </>
          ) : (
            <>
              <Text
                style={{
                  color: "#EDE6DA",
                  fontSize: 28,
                  fontWeight: "800",
                  marginBottom: 8,
                }}
              >
                Tell us about your work
              </Text>
              <Text
                style={{ color: "#A39C90", fontSize: 16, marginBottom: 32 }}
              >
                Step 2 of 2 — Location & styles
              </Text>

              <Controller
                control={control}
                name="baseCity"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    testID="reg-city"
                    label="Your City"
                    placeholder="e.g. São Paulo"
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
                    label="Your Country"
                    placeholder="e.g. Brazil"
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
                Your Tattoo Styles (select all that apply)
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
                    <TouchableOpacity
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
                        {TATTOO_STYLE_LABELS[style]}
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
                      label="I confirm I am 18 or older"
                      checked={!!value}
                      onChange={onChange}
                      error={errors.ageConfirmed?.message}
                    />
                  )}
                />
              </View>

              <TouchableOpacity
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
                  Create Artist Profile 🎉
                </Text>
              </TouchableOpacity>

              {/* Terms note */}
              <Text style={{ color: "#8A8378", fontSize: 12, textAlign: "center", marginTop: 16, lineHeight: 18 }}>
                By creating an account you agree to our{" "}
                <Text testID="terms-link" style={{ color: "#A39C90", textDecorationLine: "underline" }} onPress={() => openLegal("terms")}>
                  Terms of Service
                </Text>{" "}
                and{" "}
                <Text testID="privacy-link" style={{ color: "#A39C90", textDecorationLine: "underline" }} onPress={() => openLegal("privacy")}>
                  Privacy Policy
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
              Already have an account?{" "}
            </Text>
            <TouchableOpacity onPress={() => router.replace("/(auth)/login")}>
              <Text
                style={{ color: "#F07A66", fontSize: 14, fontWeight: "600" }}
              >
                Sign in
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
