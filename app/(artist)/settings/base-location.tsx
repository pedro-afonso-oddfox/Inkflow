/**
 * BASE LOCATION SCREEN
 *
 * Lets an artist update the city and country they're based in.
 * This is shown on their public profile and used for filtering in Explore.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Input, Button } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateArtistProfile } from "@services/firebase/firestore";

const schema = z.object({
  baseCity: z.string().min(2, "Please enter your city").max(100, "Too long"),
  baseCountry: z.string().min(2, "Please enter your country").max(100, "Too long"),
});

type FormData = z.infer<typeof schema>;

export default function BaseLocationScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { setUser, user } = useAuthStore();
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      baseCity: artist?.baseCity ?? "",
      baseCountry: artist?.baseCountry ?? "",
    },
  });

  const onSubmit = async (data: FormData) => {
    if (!artist) return;
    setIsSaving(true);
    try {
      await updateArtistProfile(artist.id, {
        baseCity: data.baseCity,
        baseCountry: data.baseCountry,
      });
      if (user) setUser({ ...user, baseCity: data.baseCity, baseCountry: data.baseCountry } as typeof user);
      router.back();
    } catch (err: any) {
      Alert.alert("Save failed", err.message ?? "Could not update location. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!artist) return null;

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
          {/* Header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
            <TouchableOpacity onPress={() => router.back()}>
              <Text style={{ color: "#F07A66", fontSize: 16 }}>← Back</Text>
            </TouchableOpacity>
            <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>Base Location</Text>
            <View style={{ width: 60 }} />
          </View>

          <Text style={{ color: "#A39C90", fontSize: 14, lineHeight: 20, marginBottom: 24 }}>
            Your base location appears on your public profile and helps clients find artists near them.
          </Text>

          <Controller
            control={control}
            name="baseCity"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="City"
                placeholder="e.g. São Paulo"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.baseCity?.message}
                maxLength={100}
              />
            )}
          />

          <Controller
            control={control}
            name="baseCountry"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Country"
                placeholder="e.g. Brazil"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.baseCountry?.message}
                maxLength={100}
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
            Save Location
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
