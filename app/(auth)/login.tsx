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
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input } from "@components/ui";
import { signIn, fetchUserProfile, getUserRoles } from "@services/firebase/auth";
import { useAuthStore } from "@stores/authStore";
import { UserRole } from "@/types/models";

// ─── Validation Schema ────────────────────────────────────────────────────────

const makeLoginSchema = (t: TFunction) =>
  z.object({
    email: z.string().email(t("login.invalidEmail")),
    password: z.string().min(6, t("login.passwordMin", { count: 6 })),
  });

type LoginFormData = z.infer<ReturnType<typeof makeLoginSchema>>;

export default function LoginScreen() {
  const { t } = useTranslation();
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
    resolver: zodResolver(makeLoginSchema(t)),
    defaultValues: { email: "", password: "" },
  });

  const routeForRole = (role: UserRole) =>
    role === UserRole.ARTIST ? "/(artist)/dashboard" : "/(client)/artists";

  const handleRoleSelect = async (role: UserRole) => {
    if (!pendingUid) return;
    setIsLoading(true);
    try {
      const profile = await fetchUserProfile(pendingUid, role);
      if (!profile) {
        Alert.alert(t("login.errorTitle"), t("login.profileNotFound"));
        return;
      }
      setUser(profile);
      setPendingUid(null);
      setAvailableRoles([]);
      router.replace(routeForRole(role) as any);
    } catch (error: any) {
      Alert.alert(t("login.errorTitle"), error.message ?? t("login.somethingWrong"));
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
        Alert.alert(t("login.errorTitle"), t("login.accountNotFound"));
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
        Alert.alert(t("login.errorTitle"), t("login.accountNotFound"));
        return;
      }
      setUser(profile);
      router.replace(routeForRole(roles[0]) as any);
    } catch (error: any) {
      const message =
        error.code === "auth/invalid-credential"
          ? t("login.invalidCredential")
          : error.code === "auth/too-many-requests"
            ? t("login.tooManyRequests")
            : t("login.genericError");
      Alert.alert(t("login.failedTitle"), message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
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
              backgroundColor: "#1C1A18",
              borderRadius: 16,
              padding: 24,
              width: "100%",
              gap: 12,
            }}
          >
            <Text
              style={{
                color: "#EDE6DA",
                fontSize: 20,
                fontWeight: "700",
                marginBottom: 4,
                textAlign: "center",
              }}
            >
              {t("login.whichAccount")}
            </Text>
            <Text
              style={{
                color: "#A39C90",
                fontSize: 14,
                textAlign: "center",
                marginBottom: 8,
              }}
            >
              {t("login.bothAccounts")}
            </Text>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              onPress={() => handleRoleSelect(UserRole.ARTIST)}
            >
              {t("login.enterAsArtist")}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              onPress={() => handleRoleSelect(UserRole.CLIENT)}
            >
              {t("login.enterAsClient")}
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
          <TouchableOpacity accessibilityRole="button"
            onPress={() => router.back()}
            style={{ marginBottom: 32 }}
          >
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
          </TouchableOpacity>

          <Text accessibilityRole="header"
            style={{
              color: "#EDE6DA",
              fontSize: 32,
              fontWeight: "800",
              marginBottom: 8,
            }}
          >
            {t("login.title")}
          </Text>
          <Text
            style={{ color: "#A39C90", fontSize: 16, marginBottom: 40 }}
          >
            {t("login.subtitle")}
          </Text>

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="email-input"
                label={t("auth.email")}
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
                label={t("auth.password")}
                placeholder="••••••••"
                isPassword
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />

          <TouchableOpacity accessibilityRole="button"
            onPress={() => router.push("/(auth)/forgot-password")}
            style={{ alignSelf: "flex-end", marginTop: -8, marginBottom: 32 }}
          >
            <Text style={{ color: "#F07A66", fontSize: 14 }}>
              {t("auth.forgotPassword")}
            </Text>
          </TouchableOpacity>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
            onPress={handleSubmit(onSubmit)}
          >
            {t("login.signIn")}
          </Button>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              marginTop: 32,
            }}
          >
            <Text style={{ color: "#A39C90", fontSize: 14 }}>
              {t("login.noAccount")}{" "}
            </Text>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => router.push(registerHref as any)}
            >
              <Text
                style={{ color: "#F07A66", fontSize: 14, fontWeight: "600" }}
              >
                {t("login.signUp")}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
