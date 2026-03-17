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
  Modal,
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input, Badge } from "@components/ui";
import { registerArtist } from "@services/firebase/auth";
import { useAuthStore } from "@stores/authStore";
import { TattooStyle, UserRole } from "@/types/models";
import { TATTOO_STYLE_LABELS } from "@utils/constants";

// ─── Validation Schema ─────────────────────────────────────────────────────────

const registerSchema = z
  .object({
    displayName: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Please enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
    baseCity: z.string().min(2, "Please enter your city"),
    baseCountry: z.string().min(2, "Please enter your country"),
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
  const [debugError, setDebugError] = useState<string | null>(null);
  const { setUser } = useAuthStore();

  const {
    control,
    handleSubmit,
    trigger, // trigger validates specific fields without submitting
    formState: { errors },
    getValues,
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
    },
  });

  const handleNextStep = async () => {
    // Validate only the first step fields before proceeding
    const isValid = await trigger([
      "displayName",
      "email",
      "password",
      "confirmPassword",
    ]);
    console.log("[RegisterArtist] Step 1 validation result:", isValid);
    if (isValid) {
      console.log("[RegisterArtist] Setting step to 2");
      setStep(2);
      console.log("[RegisterArtist] Step should now be 2");
    }
  };

  const toggleStyle = (style: TattooStyle) => {
    setSelectedStyles((prev) =>
      prev.includes(style)
        ? prev.filter((s) => s !== style)
        : [...prev, style]
    );
  };

  const onSubmit = async (data: RegisterFormData) => {
    console.log("[RegisterArtist] ✅ onSubmit called! Data:", {
      email: data.email,
      displayName: data.displayName,
      baseCity: data.baseCity,
      baseCountry: data.baseCountry,
      selectedStyles: selectedStyles,
    });
    setIsLoading(true);
    setDebugError(null);
    try {
      console.log("[RegisterArtist] Starting registration for:", data.email);
      const profile = await registerArtist(
        data.email,
        data.password,
        data.displayName,
        data.baseCity,
        data.baseCountry
      );
      console.log("[RegisterArtist] Profile created:", profile.id);
      
      // Persist selected styles after profile creation
      if (selectedStyles.length > 0) {
        console.log("[RegisterArtist] Updating styles:", selectedStyles);
        const { updateArtistProfile } = await import("@services/firebase/firestore");
        await updateArtistProfile(profile.id, { styles: selectedStyles });
        console.log("[RegisterArtist] Styles updated successfully");
      }
      
      setUser({ ...profile, styles: selectedStyles });
      console.log("[RegisterArtist] Auth store updated, navigating to dashboard");
      router.replace("/(artist)/dashboard");
    } catch (error: any) {
      console.error("[RegisterArtist] Full error:", error);
      const errorMsg = error.message ?? error.code ?? "Unknown error";
      setDebugError(JSON.stringify({
        code: error.code,
        message: error.message,
        stack: error.stack?.split('\n')[0],
      }, null, 2));
      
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
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      {/* ── Debug Error Display Modal ── */}
      <Modal
        visible={!!debugError}
        transparent
        animationType="fade"
        onRequestClose={() => setDebugError(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.9)",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
          }}
        >
          <View
            style={{
              backgroundColor: "#1A1A1A",
              borderRadius: 12,
              padding: 20,
              borderWidth: 1,
              borderColor: "#ef4444",
              maxHeight: "80%",
            }}
          >
            <Text
              style={{
                color: "#ef4444",
                fontSize: 16,
                fontWeight: "700",
                marginBottom: 12,
              }}
            >
              🐛 Debug Error
            </Text>
            <ScrollView style={{ maxHeight: 300 }}>
              <Text
                style={{
                  color: "#FAFAFA",
                  fontSize: 12,
                  fontFamily: "Courier New",
                  lineHeight: 18,
                }}
              >
                {debugError}
              </Text>
            </ScrollView>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onPress={() => setDebugError(null)}
              style={{ marginTop: 16 }}
            >
              Close
            </Button>
          </View>
        </View>
      </Modal>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, padding: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <TouchableOpacity
            onPress={() => (step === 1 ? router.back() : setStep(1))}
            style={{ marginBottom: 32 }}
          >
            <Text style={{ color: "#9333ea", fontSize: 16 }}>← Back</Text>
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
                  backgroundColor: s <= step ? "#9333ea" : "#2E2E2E",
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
                  color: "#FAFAFA",
                  fontSize: 28,
                  fontWeight: "800",
                  marginBottom: 8,
                }}
              >
                Create your artist profile
              </Text>
              <Text
                style={{ color: "#A3A3A3", fontSize: 16, marginBottom: 32 }}
              >
                Step 1 of 2 — Your account details
              </Text>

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

              <Button
                variant="primary"
                size="lg"
                fullWidth
                onPress={handleNextStep}
                style={{ marginTop: 8 }}
              >
                Continue
              </Button>
            </>
          ) : (
            <>
              <Text
                style={{
                  color: "#FAFAFA",
                  fontSize: 28,
                  fontWeight: "800",
                  marginBottom: 8,
                }}
              >
                Tell us about your work
              </Text>
              <Text
                style={{ color: "#A3A3A3", fontSize: 16, marginBottom: 32 }}
              >
                Step 2 of 2 — Location & styles
              </Text>

              <Controller
                control={control}
                name="baseCity"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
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
                  color: "#A3A3A3",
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
                        borderColor: isSelected ? "#9333ea" : "#2E2E2E",
                        backgroundColor: isSelected ? "#2e1065" : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          color: isSelected ? "#c084fc" : "#A3A3A3",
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

              <TouchableOpacity
                onPress={async () => {
                  console.log("[RegisterArtist] Create button pressed");
                  console.log("[RegisterArtist] Current form errors:", errors);
                  console.log("[RegisterArtist] Form values:", getValues());
                  try {
                    await handleSubmit(onSubmit)();
                  } catch (error) {
                    console.error("[RegisterArtist] handleSubmit error:", error);
                  }
                }}
                style={{
                  backgroundColor: "#9333ea",
                  paddingVertical: 16,
                  paddingHorizontal: 32,
                  borderRadius: 14,
                  marginTop: 16,
                  opacity: isLoading ? 0.6 : 1,
                }}
              >
                <Text style={{ color: "#FAFAFA", fontSize: 17, fontWeight: "700", textAlign: "center" }}>
                  Create Artist Profile 🎉
                </Text>
              </TouchableOpacity>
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
            <Text style={{ color: "#A3A3A3", fontSize: 14 }}>
              Already have an account?{" "}
            </Text>
            <TouchableOpacity onPress={() => router.replace("/(auth)/login")}>
              <Text
                style={{ color: "#9333ea", fontSize: 14, fontWeight: "600" }}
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
