/**
 * ARTIST PRICING SCREEN
 *
 * Lets artists set their session price range and currency.
 * Shown on their public profile as "From €X" (formatted in the artist's currency).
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
  FlatList,
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Input, Button } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateArtistProfile } from "@services/firebase/firestore";

// ─── Supported currencies ────────────────────────────────────────────────────

const CURRENCIES = [
  { code: "EUR", label: "EUR — Euro" },
  { code: "USD", label: "USD — US Dollar" },
  { code: "GBP", label: "GBP — British Pound" },
  { code: "BRL", label: "BRL — Brazilian Real" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "AUD", label: "AUD — Australian Dollar" },
  { code: "JPY", label: "JPY — Japanese Yen" },
  { code: "MXN", label: "MXN — Mexican Peso" },
  { code: "CHF", label: "CHF — Swiss Franc" },
  { code: "INR", label: "INR — Indian Rupee" },
  { code: "KRW", label: "KRW — South Korean Won" },
  { code: "ARS", label: "ARS — Argentine Peso" },
  { code: "CLP", label: "CLP — Chilean Peso" },
  { code: "COP", label: "COP — Colombian Peso" },
  { code: "PEN", label: "PEN — Peruvian Sol" },
] as const;

type CurrencyCode = typeof CURRENCIES[number]["code"];

// ─── Validation ──────────────────────────────────────────────────────────────

const schema = z
  .object({
    priceRangeMin: z
      .string()
      .regex(/^\d+$/, "Must be a whole number")
      .transform(Number)
      .refine((n) => n >= 0, "Must be 0 or more"),
    priceRangeMax: z
      .string()
      .regex(/^\d+$/, "Must be a whole number")
      .transform(Number)
      .refine((n) => n >= 0, "Must be 0 or more"),
  })
  .refine((d) => d.priceRangeMax >= d.priceRangeMin, {
    message: "Max must be ≥ min",
    path: ["priceRangeMax"],
  });

// z.input gives the pre-transform shape (strings from TextInput)
// z.output / z.infer gives the post-transform shape (numbers after .transform(Number))
type FormInput = z.input<typeof schema>;
type FormData = z.output<typeof schema>;

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function ArtistPricingScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { setUser, user } = useAuthStore();

  const [currency, setCurrency] = useState<CurrencyCode>(
    (artist?.currency as CurrencyCode) ?? "EUR"
  );
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      priceRangeMin: String(artist?.priceRangeMin ?? 0),
      priceRangeMax: String(artist?.priceRangeMax ?? 0),
    },
  });

  const onSubmit = async (data: FormData | FormInput) => {
    if (!artist) return;
    setIsSaving(true);
    try {
      const updates = {
        priceRangeMin: Number(data.priceRangeMin),
        priceRangeMax: Number(data.priceRangeMax),
        currency,
      };
      await updateArtistProfile(artist.id, updates);
      if (user) setUser({ ...user, ...updates } as typeof user);
      router.back();
    } catch (err: any) {
      Alert.alert("Save failed", err.message ?? "Could not save pricing.");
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
            <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>Pricing</Text>
            <View style={{ width: 60 }} />
          </View>

          <Text style={{ color: "#A39C90", fontSize: 13, marginBottom: 24, lineHeight: 20 }}>
            Set your price range so clients know what to expect. Shown as "From $X · {currency}" on your public profile.
          </Text>

          {/* Min / Max row */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="priceRangeMin"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Minimum price"
                    placeholder="100"
                    keyboardType="numeric"
                    value={String(value)}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.priceRangeMin?.message}
                  />
                )}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="priceRangeMax"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Maximum price"
                    placeholder="500"
                    keyboardType="numeric"
                    value={String(value)}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.priceRangeMax?.message}
                  />
                )}
              />
            </View>
          </View>

          {/* Currency picker */}
          <View style={{ marginBottom: 32, marginTop: 4 }}>
            <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Currency
            </Text>
            <TouchableOpacity
              onPress={() => setShowCurrencyPicker(true)}
              style={{
                backgroundColor: "#1C1A18",
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#34302B",
                padding: 14,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#EDE6DA", fontSize: 15 }}>
                {CURRENCIES.find((c) => c.code === currency)?.label ?? currency}
              </Text>
              <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
            </TouchableOpacity>
          </View>

          <Button variant="primary" size="lg" fullWidth isLoading={isSaving} onPress={handleSubmit(onSubmit)}>
            Save Pricing
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Currency picker modal */}
      <Modal
        visible={showCurrencyPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowCurrencyPicker(false)}
      >
        <View style={{ flex: 1, backgroundColor: "#121110" }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1C1A18" }}>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>Select Currency</Text>
            <TouchableOpacity onPress={() => setShowCurrencyPicker(false)}>
              <Text style={{ color: "#F07A66", fontSize: 16 }}>Done</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={CURRENCIES}
            keyExtractor={(item) => item.code}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setCurrency(item.code);
                  setShowCurrencyPicker(false);
                }}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: "#1C1A18",
                }}
              >
                <Text style={{ color: "#EDE6DA", fontSize: 15 }}>{item.label}</Text>
                {currency === item.code && (
                  <Text style={{ color: "#F07A66", fontSize: 18 }}>✓</Text>
                )}
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}
