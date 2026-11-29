import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, Alert,
  KeyboardAvoidingView, Platform, ScrollView
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input } from "@components/ui";
import { resetPassword } from "@services/firebase/auth";

const schema = z.object({
  email: z.string().email("Please enter a valid email address"),
});
type FormData = z.infer<typeof schema>;

export default function ForgotPasswordScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      await resetPassword(data.email);
      setSent(true);
    } catch {
      Alert.alert("Error", "Could not send reset email. Please check the address.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 32 }}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← Back</Text>
          </TouchableOpacity>

          <Text style={{ color: "#EDE6DA", fontSize: 28, fontWeight: "800", marginBottom: 8 }}>
            Reset Password
          </Text>

          {sent ? (
            <View style={{ marginTop: 32, alignItems: "center" }}>
              <Text style={{ fontSize: 56, marginBottom: 16 }}>📬</Text>
              <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "700", textAlign: "center", marginBottom: 8 }}>
                Check your inbox
              </Text>
              <Text style={{ color: "#A39C90", textAlign: "center", lineHeight: 22 }}>
                We've sent a password reset link. Check your spam folder if you don't see it.
              </Text>
              <Button variant="primary" onPress={() => router.replace("/(auth)/login")} style={{ marginTop: 32 }}>
                Back to Login
              </Button>
            </View>
          ) : (
            <>
              <Text style={{ color: "#A39C90", fontSize: 16, marginBottom: 32 }}>
                Enter your email and we'll send you a reset link.
              </Text>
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
              <Button variant="primary" size="lg" fullWidth isLoading={isLoading} onPress={handleSubmit(onSubmit)}>
                Send Reset Link
              </Button>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
