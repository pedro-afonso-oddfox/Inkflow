import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, Alert,
  KeyboardAvoidingView, Platform, ScrollView
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input } from "@components/ui";
import { resetPassword } from "@services/firebase/auth";

const makeSchema = (t: TFunction) =>
  z.object({
    email: z.string().email(t("login.invalidEmail")),
  });
type FormData = z.infer<ReturnType<typeof makeSchema>>;

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(makeSchema(t)),
    defaultValues: { email: "" },
  });

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      await resetPassword(data.email);
      setSent(true);
    } catch {
      Alert.alert(t("login.errorTitle"), t("login.forgot.sendError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginBottom: 32 }}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
          </TouchableOpacity>

          <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 28, fontWeight: "800", marginBottom: 8 }}>
            {t("login.forgot.title")}
          </Text>

          {sent ? (
            <View style={{ marginTop: 32, alignItems: "center" }}>
              <Text style={{ fontSize: 56, marginBottom: 16 }}>📬</Text>
              <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "700", textAlign: "center", marginBottom: 8 }}>
                {t("login.forgot.checkInbox")}
              </Text>
              <Text style={{ color: "#A39C90", textAlign: "center", lineHeight: 22 }}>
                {t("login.forgot.sentBody")}
              </Text>
              <Button variant="primary" onPress={() => router.replace("/(auth)/login")} style={{ marginTop: 32 }}>
                {t("login.forgot.backToLogin")}
              </Button>
            </View>
          ) : (
            <>
              <Text style={{ color: "#A39C90", fontSize: 16, marginBottom: 32 }}>
                {t("login.forgot.intro")}
              </Text>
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
              <Button variant="primary" size="lg" fullWidth isLoading={isLoading} onPress={handleSubmit(onSubmit)}>
                {t("login.forgot.send")}
              </Button>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
