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
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { Input, Button } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateArtistProfile } from "@services/firebase/firestore";
import { CANCELLATION_WINDOW_OPTIONS, DEFAULT_CANCELLATION_HOURS } from "@utils/cancellation";

// ─── Supported currencies ────────────────────────────────────────────────────

const CURRENCIES = [
  { code: "EUR", nameKey: "artistSettings.pricing.currencies.EUR" },
  { code: "USD", nameKey: "artistSettings.pricing.currencies.USD" },
  { code: "GBP", nameKey: "artistSettings.pricing.currencies.GBP" },
  { code: "BRL", nameKey: "artistSettings.pricing.currencies.BRL" },
  { code: "CAD", nameKey: "artistSettings.pricing.currencies.CAD" },
  { code: "AUD", nameKey: "artistSettings.pricing.currencies.AUD" },
  { code: "JPY", nameKey: "artistSettings.pricing.currencies.JPY" },
  { code: "MXN", nameKey: "artistSettings.pricing.currencies.MXN" },
  { code: "CHF", nameKey: "artistSettings.pricing.currencies.CHF" },
  { code: "INR", nameKey: "artistSettings.pricing.currencies.INR" },
  { code: "KRW", nameKey: "artistSettings.pricing.currencies.KRW" },
  { code: "ARS", nameKey: "artistSettings.pricing.currencies.ARS" },
  { code: "CLP", nameKey: "artistSettings.pricing.currencies.CLP" },
  { code: "COP", nameKey: "artistSettings.pricing.currencies.COP" },
  { code: "PEN", nameKey: "artistSettings.pricing.currencies.PEN" },
] as const;

type CurrencyCode = typeof CURRENCIES[number]["code"];

// ─── Validation ──────────────────────────────────────────────────────────────
// Messages are i18n keys, translated at display.

const schema = z
  .object({
    priceRangeMin: z
      .string()
      .regex(/^\d+$/, "artistSettings.pricing.wholeNumber")
      .transform(Number)
      .refine((n) => n >= 0, "artistSettings.pricing.zeroOrMore"),
    priceRangeMax: z
      .string()
      .regex(/^\d+$/, "artistSettings.pricing.wholeNumber")
      .transform(Number)
      .refine((n) => n >= 0, "artistSettings.pricing.zeroOrMore"),
  })
  .refine((d) => d.priceRangeMax >= d.priceRangeMin, {
    message: "artistSettings.pricing.maxBelowMin",
    path: ["priceRangeMax"],
  });

// z.input gives the pre-transform shape (strings from TextInput)
// z.output / z.infer gives the post-transform shape (numbers after .transform(Number))
type FormInput = z.input<typeof schema>;
type FormData = z.output<typeof schema>;

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function ArtistPricingScreen() {
  const { t } = useTranslation();
  const currencyLabel = (c: { code: string; nameKey: string }) => `${c.code} · ${t(c.nameKey)}`;
  const artist = useAuthStore(selectArtistProfile);
  const { setUser, user } = useAuthStore();

  const [currency, setCurrency] = useState<CurrencyCode>(
    (artist?.currency as CurrencyCode) ?? "EUR"
  );
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [cancelHours, setCancelHours] = useState<number>(artist?.cancellationWindowHours ?? DEFAULT_CANCELLATION_HOURS);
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
        cancellationWindowHours: cancelHours,
      };
      await updateArtistProfile(artist.id, updates);
      if (user) setUser({ ...user, ...updates } as typeof user);
      router.back();
    } catch (err: any) {
      Alert.alert(t("artistSettings.saveFailed"), err.message ?? t("artistSettings.pricing.saveError"));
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
            <TouchableOpacity accessibilityRole="button" onPress={() => router.back()}>
              <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
            </TouchableOpacity>
            <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>{t("artistSettings.pricing.title")}</Text>
            <View style={{ width: 60 }} />
          </View>

          <Text style={{ color: "#A39C90", fontSize: 13, marginBottom: 24, lineHeight: 20 }}>
            {t("artistSettings.pricing.intro", { currency })}
          </Text>

          {/* Min / Max row */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="priceRangeMin"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("artistSettings.pricing.minPrice")}
                    placeholder="100"
                    keyboardType="numeric"
                    value={String(value)}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.priceRangeMin?.message ? t(errors.priceRangeMin.message) : undefined}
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
                    label={t("artistSettings.pricing.maxPrice")}
                    placeholder="500"
                    keyboardType="numeric"
                    value={String(value)}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.priceRangeMax?.message ? t(errors.priceRangeMax.message) : undefined}
                  />
                )}
              />
            </View>
          </View>

          {/* Currency picker */}
          <View style={{ marginBottom: 32, marginTop: 4 }}>
            <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              {t("artistSettings.pricing.currency")}
            </Text>
            <TouchableOpacity accessibilityRole="button"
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
                {(() => { const c = CURRENCIES.find((x) => x.code === currency); return c ? currencyLabel(c) : currency; })()}
              </Text>
              <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
            </TouchableOpacity>
          </View>

          {/* Cancellation policy for deposits */}
          <View style={{ marginBottom: 32 }}>
            <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              {t("cancellation.settingTitle")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {CANCELLATION_WINDOW_OPTIONS.map((h) => {
                const active = h === cancelHours;
                return (
                  <TouchableOpacity
                    key={h}
                    onPress={() => setCancelHours(h)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    style={{ paddingHorizontal: 14, height: 36, justifyContent: "center", borderRadius: 18, borderWidth: 1, borderColor: active ? "#E8553F" : "#34302B", backgroundColor: active ? "#2B1A16" : "#1C1A18" }}
                  >
                    <Text style={{ color: active ? "#F07A66" : "#EDE6DA", fontSize: 14, fontWeight: active ? "700" : "500" }}>
                      {t(`cancellation.option.${h}`)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={{ color: "#8A8378", fontSize: 13, lineHeight: 19, marginTop: 10 }}>
              {cancelHours === 0 ? t("cancellation.settingHintNone") : t("cancellation.settingHint", { hours: cancelHours })}
            </Text>
          </View>

          <Button variant="primary" size="lg" fullWidth isLoading={isSaving} onPress={handleSubmit(onSubmit)}>
            {t("artistSettings.pricing.save")}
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
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>{t("artistSettings.pricing.selectCurrency")}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setShowCurrencyPicker(false)}>
              <Text style={{ color: "#F07A66", fontSize: 16 }}>{t("common.done")}</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={CURRENCIES}
            keyExtractor={(item) => item.code}
            renderItem={({ item }) => (
              <TouchableOpacity accessibilityRole="button"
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
                <Text style={{ color: "#EDE6DA", fontSize: 15 }}>{currencyLabel(item)}</Text>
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
