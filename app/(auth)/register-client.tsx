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
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input, Checkbox } from "@components/ui";
import { registerClient } from "@services/firebase/auth";
import { useAuthStore } from "@stores/authStore";
import { openLegal } from "@utils/legal";

const schema = z
  .object({
    displayName: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Please enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
    // InkFlow is 18+ (tattoo services). Stored as ageConfirmedAt on the profile.
    ageConfirmed: z.boolean().refine((v) => v, "You must be 18 or older to use InkFlow"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type FormData = z.infer<typeof schema>;

export default function RegisterClientScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const { setUser } = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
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
            ? "Password is too weak. Use at least 8 characters."
            : err.code === "auth/network-request-failed"
              ? "Network error. Check your connection and try again."
              : err.message ?? "Registration failed. Please try again.";
      Alert.alert("Registration Failed", msg);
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
          <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 32 }}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← Back</Text>
          </TouchableOpacity>

          {/* Header */}
          <Text style={{ fontSize: 60, marginBottom: 16 }}>🎨</Text>
          <Text style={{ color: "#EDE6DA", fontSize: 28, fontWeight: "800", marginBottom: 8 }}>
            Create your account
          </Text>
          <Text style={{ color: "#A39C90", fontSize: 15, lineHeight: 22, marginBottom: 32 }}>
            Browse artists, book appointments, and track your tattoo journey.
          </Text>

          {/* Form */}
          <Controller
            control={control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="reg-name"
                label="Your Name"
                placeholder="Alex Johnson"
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
                label="Email"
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
                label="Password"
                placeholder="At least 8 characters"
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
                label="Confirm Password"
                placeholder="Repeat your password"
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
                label="I confirm I am 18 or older"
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
            Create Account
          </Button>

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

          {/* Login link */}
          <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 24, gap: 4 }}>
            <Text style={{ color: "#A39C90", fontSize: 14 }}>Already have an account?</Text>
            <TouchableOpacity onPress={() => router.push("/(auth)/login")}>
              <Text style={{ color: "#F07A66", fontSize: 14, fontWeight: "700" }}>Log in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
