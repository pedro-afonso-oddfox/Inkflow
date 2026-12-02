/**
 * WEEKLY FLASH DROP — artist side (concept B)
 *
 * The artist puts up to MAX_FLASH_PER_WEEK designs on this week's sheet for
 * their city. Each is tattooed once; clients claim by paying the deposit,
 * which needs Stripe payouts to be set up.
 */

import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Alert, Modal, KeyboardAvoidingView, Platform } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import type { FlashDesign } from "@/types/models";
import { Button, Input } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { subscribeArtistFlash, createFlashDesign, deleteFlashDesign, newFlashId } from "@services/firebase/flash";
import { isoWeek, MAX_FLASH_PER_WEEK } from "@utils/flash";
import { formatMoney, FALLBACK_CURRENCY } from "@utils/money";
import { STORAGE_PATHS } from "@utils/constants";
import { colors, spacing, radii, typography, fonts } from "@theme";
import { useScreenFocused } from "@hooks/useScreenFocused";

const STATUS_COLOR = { available: colors.success, held: colors.warning, claimed: colors.accent } as const;

function toNumber(s: string): number {
  return Number(s.replace(",", "."));
}

export default function ArtistFlashScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split("-")[0] ?? "en";
  const artist = useAuthStore(selectArtistProfile);
  const week = isoWeek(new Date());
  const currency = artist?.currency ?? FALLBACK_CURRENCY;
  const { pickMedia, uploadToStorage, isUploading } = useMediaUpload();

  const [designs, setDesigns] = useState<FlashDesign[]>([]);
  const focused = useScreenFocused();
  useEffect(() => {
    if (!artist?.id || !focused) return;
    return subscribeArtistFlash(artist.id, week.id, setDesigns);
  }, [artist?.id, week.id, focused]);

  const [formOpen, setFormOpen] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [sizeCm, setSizeCm] = useState("");
  const [price, setPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [saving, setSaving] = useState(false);

  if (!artist) return null;
  const full = designs.length >= MAX_FLASH_PER_WEEK;

  function resetForm() {
    setImageUri(null); setTitle(""); setSizeCm(""); setPrice(""); setDeposit("");
  }

  async function handlePick() {
    const asset = await pickMedia("images", true);
    if (asset) setImageUri(asset.uri);
  }

  async function handlePublish() {
    const p = toNumber(price), dep = toNumber(deposit), size = toNumber(sizeCm);
    if (!imageUri || !title.trim() || !(p > 0) || !(dep > 0) || dep > p || !(size > 0)) {
      Alert.alert(t("flash.artist.invalid"));
      return;
    }
    if (full) {
      Alert.alert(t("flash.artist.full", { max: MAX_FLASH_PER_WEEK }));
      return;
    }
    setSaving(true);
    try {
      const id = newFlashId();
      const url = await uploadToStorage(imageUri, STORAGE_PATHS.flash(artist!.id, `${id}.jpg`));
      await createFlashDesign(id, artist!, { imageUrl: url, title, sizeCm: size, price: p, deposit: dep });
      resetForm();
      setFormOpen(false);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(d: FlashDesign) {
    Alert.alert(t("flash.artist.deleteConfirm"), d.title, [
      { text: t("flash.artist.cancel"), style: "cancel" },
      { text: t("flash.artist.delete"), style: "destructive", onPress: () => deleteFlashDesign(d.id).catch(() => {}) },
    ]);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBase }} edges={["bottom"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()}>
          <Text style={{ color: colors.accent, fontSize: typography.xl }}>← {t("common.back")}</Text>
        </TouchableOpacity>

        <View>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: typography.display, lineHeight: typography.display, color: colors.textPrimary, textTransform: "uppercase" }}>
            {t("flash.artist.title")}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: typography.md, marginTop: spacing.xs }}>
            {t("flash.artist.sheet", { city: artist.baseCity })} · {t("flash.sheetNo", { week: week.week })}
          </Text>
          <Text style={{ color: colors.textTertiary, fontSize: typography.sm, marginTop: 2 }}>
            {t("flash.artist.limit", { count: designs.length, max: MAX_FLASH_PER_WEEK })} · {t("flash.closes")}
          </Text>
        </View>

        {!artist.depositsEnabled && (
          <View style={{ backgroundColor: colors.bgCard, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.tape, gap: spacing.md }}>
            <Text style={{ color: colors.textPrimary, fontSize: typography.md, lineHeight: 20 }}>{t("flash.artist.needsPayouts")}</Text>
            <Button variant="secondary" size="md" onPress={() => router.push("/(artist)/settings/payouts" as any)}>
              {t("flash.artist.setUpPayouts")}
            </Button>
          </View>
        )}

        {designs.length === 0 ? (
          <Text style={{ color: colors.textSecondary, fontSize: typography.md, lineHeight: 20 }}>
            {t("flash.artist.empty", { max: MAX_FLASH_PER_WEEK })}
          </Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {designs.map((d) => (
              <View key={d.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.bgCard, borderRadius: radii.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.bgBorder }}>
                <Image source={{ uri: d.imageUrl }} style={{ width: 56, height: 56, borderRadius: radii.sm, backgroundColor: colors.textPrimary }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.textPrimary, fontSize: typography.lg, fontWeight: typography.semibold }}>{d.title}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: typography.sm }}>
                    {d.sizeCm} cm · {formatMoney(d.price, d.currency, lang)}
                  </Text>
                  <Text style={{ color: STATUS_COLOR[d.status], fontSize: typography.sm, fontWeight: typography.semibold, marginTop: 2 }}>
                    {t(`flash.artist.status.${d.status}`)}
                  </Text>
                </View>
                {d.status === "available" && (
                  <TouchableOpacity onPress={() => handleDelete(d)} accessibilityRole="button" style={{ padding: spacing.sm }}>
                    <Text style={{ color: colors.textTertiary, fontSize: typography.sm }}>{t("flash.artist.delete")}</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {!full && artist.depositsEnabled && (
          <Button variant="primary" size="lg" fullWidth onPress={() => setFormOpen(true)}>
            {t("flash.artist.add")}
          </Button>
        )}
      </ScrollView>

      <Modal visible={formOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setFormOpen(false)}>
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bgBase }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 32, color: colors.textPrimary, textTransform: "uppercase" }}>
              {t("flash.artist.addTitle")}
            </Text>
            <TouchableOpacity
              onPress={handlePick}
              accessibilityRole="button"
              style={{ height: 200, borderRadius: radii.lg, backgroundColor: colors.textPrimary, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
            >
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={{ width: "100%", height: "100%" }} contentFit="contain" />
              ) : (
                <Text style={{ color: colors.bgBase, fontWeight: typography.bold }}>{t("flash.artist.pick")}</Text>
              )}
            </TouchableOpacity>
            <Input label={t("flash.artist.name")} placeholder={t("flash.artist.namePlaceholder")} value={title} onChangeText={setTitle} maxLength={60} />
            <Input label={t("flash.artist.sizeCm")} keyboardType="decimal-pad" value={sizeCm} onChangeText={setSizeCm} />
            <View style={{ flexDirection: "row", gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Input label={t("flash.artist.price", { currency })} keyboardType="decimal-pad" value={price} onChangeText={setPrice} />
              </View>
              <View style={{ flex: 1 }}>
                <Input label={t("flash.artist.deposit", { currency })} keyboardType="decimal-pad" value={deposit} onChangeText={setDeposit} />
              </View>
            </View>
            <Button variant="primary" size="lg" fullWidth isLoading={saving || isUploading} onPress={handlePublish}>
              {t("flash.artist.publish")}
            </Button>
            <Button variant="ghost" size="md" fullWidth onPress={() => { resetForm(); setFormOpen(false); }}>
              {t("flash.artist.cancel")}
            </Button>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
