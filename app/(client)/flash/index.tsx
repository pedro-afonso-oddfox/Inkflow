/**
 * WEEKLY FLASH DROP — client sheet (concept B)
 *
 * A printed flash sheet for the city: bone paper, ink grid, one design per
 * cell. Each design is tattooed once. Claimed cells turn black with a red
 * stamp. Tap a design, say where it goes, claim it, pay the deposit.
 */

import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import type { FlashDesign } from "@/types/models";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { subscribeFlashSheet, getFlashCities, claimFlash } from "@services/firebase/flash";
import { isoWeek, sheetClosesAt, isClaimable } from "@utils/flash";
import { formatMoney } from "@utils/money";
import { fonts } from "@theme";
import { useScreenFocused } from "@hooks/useScreenFocused";

// Paper palette: this screen is deliberately the one light "printed" surface.
const PAPER = "#EDE6DA";
const INK = "#121110";
const RED = "#E8553F";
const RED_TEXT_ON_PAPER = "#B83A27";
const MUTED = "#4A453E";

/** Ticks once a minute, only while the screen is on show. */
function useNow(active: boolean, intervalMs = 60_000) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  return now;
}

export default function FlashSheetScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split("-")[0] ?? "en";
  const client = useAuthStore(selectClientProfile);
  // This tab stays mounted: pause the clock and the live sheet when hidden.
  const focused = useScreenFocused();
  const now = useNow(focused);
  const week = isoWeek(now);

  const { data: cities, isLoading: citiesLoading } = useQuery({
    queryKey: ["flashCities", week.id],
    queryFn: () => getFlashCities(week.id),
  });
  const [cityKey, setCityKey] = useState<string | null>(null);
  const city = cities?.find((c) => c.key === cityKey) ?? cities?.[0];

  const [designs, setDesigns] = useState<FlashDesign[] | null>(null);
  useEffect(() => setDesigns(null), [city?.key, week.id]);
  useEffect(() => {
    if (!city || !focused) return;
    return subscribeFlashSheet(city.key, week.id, setDesigns);
  }, [city?.key, week.id, focused]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = designs?.find((d) => d.id === selectedId) ?? null;
  const [placement, setPlacement] = useState("");
  const [claiming, setClaiming] = useState(false);

  const artistCount = useMemo(() => new Set(designs?.map((d) => d.artistId)).size, [designs]);

  const closes = sheetClosesAt(now).getTime() - now.getTime();
  const closesD = Math.floor(closes / 86_400_000);
  const closesH = Math.floor((closes % 86_400_000) / 3_600_000);

  async function handleClaim() {
    if (!selected) return;
    setClaiming(true);
    try {
      const appointmentId = await claimFlash(selected.id, placement);
      setSelectedId(null);
      setPlacement("");
      router.push(`/(client)/appointments/${appointmentId}/payment` as any);
    } catch (e: any) {
      Alert.alert(t("flash.claimFailed"), e?.message ?? "");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: PAPER }} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingBottom: 200 }}>
          {/* Header */}
          <View style={{ paddingHorizontal: 20, paddingTop: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
            <Text
              accessibilityRole="header"
              style={{ fontFamily: fonts.display, fontSize: 48, lineHeight: 44, color: INK, textTransform: "uppercase", flexShrink: 1 }}
            >
              {t("flash.title")}{"\n"}{city?.name ?? ""}
            </Text>
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: "600", letterSpacing: 1, color: INK, textTransform: "uppercase" }}>
                {t("flash.sheetNo", { week: week.week })}
              </Text>
              <View style={{ height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: INK, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: RED }} />
                <Text style={{ color: PAPER, fontSize: 13, fontWeight: "700" }}>
                  {t("flash.closesIn", { d: closesD, h: closesH })}
                </Text>
              </View>
            </View>
          </View>

          {/* City switcher (only when more than one city has a sheet) */}
          {cities && cities.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingTop: 14 }}>
              {cities.map((c) => {
                const active = c.key === city?.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => { setCityKey(c.key); setSelectedId(null); }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={{ paddingHorizontal: 12, height: 30, justifyContent: "center", borderRadius: 15, borderWidth: 1.5, borderColor: INK, backgroundColor: active ? INK : "transparent" }}
                  >
                    <Text style={{ color: active ? PAPER : INK, fontSize: 13, fontWeight: "700" }}>
                      {c.name} · {c.count}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* The sheet */}
          {citiesLoading || (city && !designs) ? (
            <ActivityIndicator color={INK} style={{ marginTop: 60 }} />
          ) : !city ? (
            <Text style={{ margin: 20, marginTop: 40, fontSize: 15, lineHeight: 22, color: MUTED }}>{t("flash.noCities")}</Text>
          ) : designs!.length === 0 ? (
            <Text style={{ margin: 20, marginTop: 40, fontSize: 15, color: MUTED }}>{t("flash.empty", { city: city.name })}</Text>
          ) : (
            <View style={{ marginHorizontal: 20, marginTop: 18, borderWidth: 2, borderColor: INK, flexDirection: "row", flexWrap: "wrap" }}>
              {designs!.map((d, i) => {
                const claimed = d.status === "claimed";
                const mine = claimed && d.claimedBy === client?.id;
                const held = !claimed && !isClaimable(d, now);
                const isSelected = d.id === selectedId;
                const col = i % 3;
                return (
                  <TouchableOpacity
                    key={d.id}
                    disabled={claimed || held}
                    onPress={() => setSelectedId(isSelected ? null : d.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected, disabled: claimed || held }}
                    accessibilityLabel={`${d.title}, ${d.artistName}, ${formatMoney(d.price, d.currency, lang)}${claimed ? `, ${t("flash.claimed")}` : ""}`}
                    style={{
                      width: "33.333%",
                      height: 128,
                      borderRightWidth: col < 2 ? 1 : 0,
                      borderBottomWidth: 1,
                      borderColor: INK,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      backgroundColor: claimed ? INK : "transparent",
                    }}
                  >
                    {claimed ? (
                      <>
                        <Text style={{ fontFamily: fonts.display, fontSize: 22, color: RED, textTransform: "uppercase" }}>
                          {mine ? t("flash.yours") : t("flash.claimed")}
                        </Text>
                        <Text style={{ fontSize: 11, color: "#A39C90" }}>{t("flash.claimedSub")}</Text>
                      </>
                    ) : (
                      <>
                        <Image source={{ uri: d.imageUrl }} style={{ width: 72, height: 72, opacity: held ? 0.35 : 1 }} contentFit="contain" />
                        <Text style={{ fontSize: 11, fontWeight: isSelected ? "700" : "600", color: isSelected ? RED_TEXT_ON_PAPER : INK }}>
                          {held ? t("flash.held") : isSelected ? `${t("flash.onlyOne")} · ${formatMoney(d.price, d.currency, lang)}` : formatMoney(d.price, d.currency, lang)}
                        </Text>
                      </>
                    )}
                    {isSelected && (
                      <View pointerEvents="none" style={{ position: "absolute", top: 5, left: 5, right: 5, bottom: 5, borderWidth: 3, borderColor: RED }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {city && designs && designs.length > 0 && (
            <Text style={{ paddingHorizontal: 20, paddingTop: 12, fontSize: 13, lineHeight: 19, color: MUTED }}>
              {artistCount === 1
                ? t("flash.introOne", { city: city.name })
                : t("flash.intro", { count: artistCount, city: city.name })}
            </Text>
          )}
        </ScrollView>

        {/* Claim bar */}
        {selected && (
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: INK, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20, gap: 12 }}>
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 12, color: "#A39C90" }} numberOfLines={1}>
                {selected.title} · {selected.artistName} · {selected.sizeCm} cm
              </Text>
              <Text style={{ fontSize: 15, fontWeight: "600", color: PAPER }}>
                {t("flash.depositToClaim", { amount: formatMoney(selected.deposit, selected.currency, lang) })}
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                onPress={() => router.push({ pathname: "/(client)/tryon", params: { imageUrl: selected.imageUrl, title: selected.title } } as any)}
                accessibilityRole="button"
                style={{ flex: 1, height: 52, paddingHorizontal: 12, borderRadius: 4, borderWidth: 1, borderColor: "#34302B", alignItems: "center", justifyContent: "center" }}
              >
                <Text style={{ color: PAPER, fontSize: 14, fontWeight: "700" }}>{t("tryOn.open")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleClaim}
                disabled={claiming}
                accessibilityRole="button"
                style={{ flex: 1.4, height: 52, paddingHorizontal: 22, borderRadius: 4, backgroundColor: RED, alignItems: "center", justifyContent: "center", opacity: claiming ? 0.6 : 1 }}
              >
                {claiming ? (
                  <ActivityIndicator color={INK} />
                ) : (
                  <Text style={{ color: INK, fontSize: 16, fontWeight: "800", letterSpacing: 0.5, textTransform: "uppercase" }}>
                    {t("flash.claim")}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
            <TextInput
              value={placement}
              onChangeText={setPlacement}
              placeholder={t("flash.placementPlaceholder")}
              placeholderTextColor="#8A8378"
              maxLength={100}
              accessibilityLabel={t("flash.placement")}
              style={{ backgroundColor: "#1C1A18", color: PAPER, borderRadius: 8, borderWidth: 1, borderColor: "#34302B", paddingHorizontal: 12, height: 44, fontSize: 14 }}
            />
            <Text style={{ fontSize: 12, lineHeight: 17, color: "#8A8378" }}>{t("flash.claimRules")}</Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
