/**
 * PAYOUTS SCREEN (Stripe Connect)
 *
 * Artists connect a Stripe Express account so client deposits go straight
 * to them. Stripe hosts the identity and bank details form; we open it in
 * an in-app browser and refresh the status when the artist comes back.
 */

import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import {
  getPayoutStatus, createOnboardingLink, createDashboardLink, payoutStage, PayoutStage,
} from "@services/payouts";
import { PAYOUT_COUNTRIES, countryName, guessPayoutCountry } from "@utils/stripeCountries";
import { colors, spacing, radii, typography, fonts } from "@theme";

const STAGE_COLOR: Record<PayoutStage, string> = {
  none: colors.textTertiary,
  incomplete: colors.warning,
  pending: colors.info,
  ready: colors.success,
};

export default function PayoutsScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split("-")[0] ?? "en";
  const artist = useAuthStore(selectArtistProfile);
  const [country, setCountry] = useState<string>(guessPayoutCountry(artist?.baseCountry));
  const [showCountries, setShowCountries] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["payoutStatus", artist?.id],
    queryFn: getPayoutStatus,
    enabled: !!artist?.id,
  });
  const stage = payoutStage(data);

  async function openStripe(getUrl: () => Promise<string>) {
    setBusy(true);
    try {
      const url = await getUrl();
      await WebBrowser.openAuthSessionAsync(url, "inkflow://payouts");
    } catch (e: any) {
      Alert.alert(t("payouts.errorTitle"), e?.message ?? t("payouts.errorBody"));
    } finally {
      setBusy(false);
      refetch();
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <View style={{
        flexDirection: "row", alignItems: "center",
        paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
        borderBottomWidth: 1, borderBottomColor: colors.bgBorder,
      }}>
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginRight: spacing.md }}>
          <Text style={{ color: colors.textSecondary, fontSize: typography.md }}>← {t("common.back")}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <View>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: typography.display, lineHeight: typography.display, color: colors.textPrimary, textTransform: "uppercase" }}>
            {t("payouts.title")}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: typography.md, marginTop: spacing.sm, lineHeight: 20 }}>
            {t("payouts.intro")}
          </Text>
        </View>

        {/* Status */}
        <View style={{ backgroundColor: colors.bgCard, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.bgBorder }}>
          {isLoading ? (
            <ActivityIndicator color={colors.accentLine} />
          ) : (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: STAGE_COLOR[stage] }} />
                <Text style={{ color: colors.textPrimary, fontSize: typography.xl, fontWeight: typography.bold }}>
                  {t(`payouts.stage.${stage}`)}
                </Text>
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: typography.base, marginTop: spacing.sm, lineHeight: 19 }}>
                {t(`payouts.stageHint.${stage}`)}
              </Text>
              {data?.hasAccount && !data.payoutsEnabled && data.chargesEnabled && (
                <Text style={{ color: colors.warning, fontSize: typography.sm, marginTop: spacing.sm }}>
                  {t("payouts.payoutsPaused")}
                </Text>
              )}
            </>
          )}
        </View>

        {/* Country — only before the Stripe account exists (Stripe can't change it later) */}
        {stage === "none" && !isLoading && (
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: typography.sm, fontWeight: typography.semibold, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: spacing.sm }}>
              {t("payouts.country")}
            </Text>
            <TouchableOpacity
              onPress={() => setShowCountries((v) => !v)}
              accessibilityRole="button"
              style={{ backgroundColor: colors.bgCard, borderRadius: radii.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.bgBorder, flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text style={{ color: colors.textPrimary, fontSize: typography.lg }}>{countryName(country, lang)}</Text>
              <Text style={{ color: colors.textTertiary }}>{showCountries ? "▲" : "▼"}</Text>
            </TouchableOpacity>
            {showCountries && (
              <View style={{ backgroundColor: colors.bgCard, borderRadius: radii.md, marginTop: spacing.xs, borderWidth: 1, borderColor: colors.bgBorder }}>
                {[...PAYOUT_COUNTRIES]
                  .sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang)))
                  .map((code) => (
                    <TouchableOpacity
                      key={code}
                      onPress={() => { setCountry(code); setShowCountries(false); }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: code === country }}
                      style={{ paddingVertical: spacing.md, paddingHorizontal: spacing.lg, flexDirection: "row", justifyContent: "space-between" }}
                    >
                      <Text style={{ color: colors.textPrimary, fontSize: typography.md }}>{countryName(code, lang)}</Text>
                      {code === country && <Text style={{ color: colors.accent }}>✓</Text>}
                    </TouchableOpacity>
                  ))}
              </View>
            )}
            <Text style={{ color: colors.textTertiary, fontSize: typography.sm, marginTop: spacing.sm }}>
              {t("payouts.countryHint")}
            </Text>
          </View>
        )}

        {/* Actions */}
        {!isLoading && stage !== "ready" && stage !== "pending" && (
          <Button variant="primary" size="lg" fullWidth isLoading={busy} onPress={() => openStripe(() => createOnboardingLink(country))}>
            {stage === "none" ? t("payouts.setUp") : t("payouts.continue")}
          </Button>
        )}
        {!isLoading && (stage === "ready" || stage === "pending") && (
          <Button variant="secondary" size="lg" fullWidth isLoading={busy} onPress={() => openStripe(createDashboardLink)}>
            {t("payouts.openDashboard")}
          </Button>
        )}

        <Text style={{ color: colors.textTertiary, fontSize: typography.sm, lineHeight: 18 }}>
          {t("payouts.footer")}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
