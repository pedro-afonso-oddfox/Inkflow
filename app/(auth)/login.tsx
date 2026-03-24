/**
 * LOGIN SCREEN
 *
 * 📚 LESSON: Form handling with react-hook-form + Zod.
 *
 * react-hook-form manages form state and validation.
 * Zod defines the validation schema (rules like "email must be valid").
 * @hookform/resolvers bridges them together.
 *
 * DUAL-ROLE SUPPORT:
 * A user can be both an artist and a client with the same email.
 * After a successful sign-in we check which roles exist and, if there
 * are two, show a role-selector before routing to the right dashboard.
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
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input } from "@components/ui";
import { signIn, fetchUserProfile, getUserRoles } from "@services/firebase/auth";
import { useAuthStore } from "@stores/authStore";
import { UserRole } from "@/types/models";

// ─── Validation Schema ────────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  const registerHref =
    role === "artist" ? "/(auth)/register-artist" : "/(auth)/register-client";
  const [isLoading, setIsLoading] = useState(false);
  const [pendingUid, setPendingUid] = useState<string | null>(null);
  const [availableRoles, setAvailableRoles] = useState<UserRole[]>([]);
  const { setUser } = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const routeForRole = (role: UserRole) =>
    role === UserRole.ARTIST ? "/(artist)/dashboard" : "/(client)/appointments";

  const handleRoleSelect = async (role: UserRole) => {
    if (!pendingUid) return;
    setIsLoading(true);
    try {
      const profile = await fetchUserProfile(pendingUid, role);
      if (!profile) {
        Alert.alert("Error", "Profile not found. Please contact support.");
        return;
      }
      setUser(profile);
      setPendingUid(null);
      setAvailableRoles([]);
      router.replace(routeForRole(role) as any);
    } catch (error: any) {
      Alert.alert("Error", error.message ?? "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      const firebaseUser = await signIn(data.email, data.password);
      const roles = await getUserRoles(firebaseUser.uid);

      if (roles.length === 0) {
        Alert.alert("Error", "Account data not found. Please contact support.");
        return;
      }

      if (roles.length > 1) {
        // Let the user pick which role to enter as
        setPendingUid(firebaseUser.uid);
        setAvailableRoles(roles);
        return;
      }

      // Single role — go straight in
      const profile = await fetchUserProfile(firebaseUser.uid, roles[0]);
      if (!profile) {
        Alert.alert("Error", "Account data not found. Please contact support.");
        return;
      }
      setUser(profile);
      router.replace(routeForRole(roles[0]) as any);
    } catch (error: any) {
      const message =
        error.code === "auth/invalid-credential"
          ? "Invalid email or password."
          : error.code === "auth/too-many-requests"
            ? "Too many attempts. Please try again later."
            : "Something went wrong. Please try again.";
      Alert.alert("Login Failed", message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      {/* ── Role selector modal (shown when user has both artist + client) ── */}
      <Modal
        visible={availableRoles.length > 1}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setPendingUid(null);
          setAvailableRoles([]);
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            justifyContent: "center",
            alignItems: "center",
            padding: 32,
          }}
        >
          <View
            style={{
              backgroundColor: "#1A1A1A",
              borderRadius: 16,
              padding: 24,
              width: "100%",
              gap: 12,
            }}
          >
            <Text
              style={{
                color: "#FAFAFA",
                fontSize: 20,
                fontWeight: "700",
                marginBottom: 4,
                textAlign: "center",
              }}
            >
              Which account?
            </Text>
            <Text
              style={{
                color: "#A3A3A3",
                fontSize: 14,
                textAlign: "center",
                marginBottom: 8,
              }}
            >
              You have both an artist and a client account with this email.
            </Text>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              onPress={() => handleRoleSelect(UserRole.ARTIST)}
            >
              Enter as Artist
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              onPress={() => handleRoleSelect(UserRole.CLIENT)}
            >
              Enter as Client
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
            onPress={() => router.back()}
            style={{ marginBottom: 32 }}
          >
            <Text style={{ color: "#9333ea", fontSize: 16 }}>← Back</Text>
          </TouchableOpacity>

          <Text
            style={{
              color: "#FAFAFA",
              fontSize: 32,
              fontWeight: "800",
              marginBottom: 8,
            }}
          >
            Welcome back
          </Text>
          <Text
            style={{ color: "#A3A3A3", fontSize: 16, marginBottom: 40 }}
          >
            Sign in to your InkFlow account
          </Text>

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="email-input"
                label="Email"
                placeholder="artist@studio.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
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
                testID="password-input"
                label="Password"
                placeholder="••••••••"
                isPassword
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />

          <TouchableOpacity
            onPress={() => router.push("/(auth)/forgot-password")}
            style={{ alignSelf: "flex-end", marginTop: -8, marginBottom: 32 }}
          >
            <Text style={{ color: "#9333ea", fontSize: 14 }}>
              Forgot password?
            </Text>
          </TouchableOpacity>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
            onPress={handleSubmit(onSubmit)}
          >
            Sign In
          </Button>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              marginTop: 32,
            }}
          >
            <Text style={{ color: "#A3A3A3", fontSize: 14 }}>
              Don't have an account?{" "}
            </Text>
            <TouchableOpacity
              onPress={() => router.push(registerHref as any)}
            >
              <Text
                style={{ color: "#9333ea", fontSize: 14, fontWeight: "600" }}
              >
                Sign up
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
