/**
 * DEPOSIT PAYMENT SCREEN
 *
 * Handles the deposit payment flow using Stripe's Payment Sheet.
 *
 * Flow:
 * 1. Screen mounts → calls the `createDepositPaymentIntent` Cloud Function
 *    which creates a Stripe PaymentIntent server-side and returns a client_secret
 * 2. We initialize Stripe's built-in Payment Sheet (cards, Apple Pay, Google Pay)
 * 3. User completes payment → Stripe calls our webhook → deposit marked as paid
 *
 * NOTE: Stripe requires a real device (or TestFlight) for Apple Pay.
 * Card payments work on simulators with Stripe test cards (4242 4242 4242 4242).
 *
 * SETUP:
 *   1. Add EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY to .env.local
 *   2. Run: firebase functions:secrets:set STRIPE_SECRET_KEY
 *   3. Run: firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
 *   4. Register the stripeWebhook URL in your Stripe dashboard
 */

import React, { useEffect, useState, useCallback } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { StripeProvider, useStripe } from "@stripe/stripe-react-native";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getClientAppointments, getArtistProfile } from "@services/firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { functions } from "@services/firebase/config";
import { colors, spacing, radii, typography } from "@theme";
import { queryKeys } from "@config/queryClient";
import { formatMoney } from "@utils/money";
import { DEFAULT_CANCELLATION_HOURS } from "@utils/cancellation";
import { useTranslation } from "react-i18next";

// ─── Inner component (needs StripeProvider ancestor) ──────────────────────────

function PaymentForm({ appointmentId }: { appointmentId: string }) {
  const { t } = useTranslation();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const client = useAuthStore(selectClientProfile);
  const [loading, setLoading]   = useState(true);
  const [paying, setPaying]     = useState(false);
  const [ready, setReady]       = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: appointments } = useQuery({
    queryKey: queryKeys.myAppointments(client?.id ?? ""),
    queryFn:  () => getClientAppointments(client!.id),
    enabled:  !!client?.id,
  });

  const appt = appointments?.find((a) => a.id === appointmentId);

  const { data: artist } = useQuery({
    queryKey: queryKeys.artist(appt?.artistId ?? ""),
    queryFn: () => getArtistProfile(appt!.artistId),
    enabled: !!appt?.artistId,
  });

  const initSheet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const createPI = httpsCallable<{ appointmentId: string }, { clientSecret: string }>(
        functions,
        "createDepositPaymentIntent"
      );
      const result = await createPI({ appointmentId });
      const { clientSecret } = result.data;

      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: "Inkflow",
        allowsDelayedPaymentMethods: false,
      });

      if (initError) throw new Error(initError.message);
      setReady(true);
    } catch (err: any) {
      setError(err?.message ?? t("clientPayment.initFailed"));
    } finally {
      setLoading(false);
    }
  }, [appointmentId, initPaymentSheet, t]);

  useEffect(() => {
    initSheet();
  }, [initSheet]);

  async function handlePay() {
    if (!ready) return;
    setPaying(true);
    try {
      const { error: payError } = await presentPaymentSheet();
      if (payError) {
        if (payError.code !== "Canceled") {
          Alert.alert(t("clientPayment.failedTitle"), payError.message);
        }
      } else {
        if (client?.id) {
          queryClient.invalidateQueries({ queryKey: queryKeys.myAppointments(client.id) });
        }
        Alert.alert(
          t("clientPayment.successTitle"),
          t("clientPayment.successBody"),
          [{ text: t("clientPayment.ok"), onPress: () => router.back() }]
        );
      }
    } finally {
      setPaying(false);
    }
  }

  return (
    <View style={{ flex: 1, padding: spacing.lg }}>
      {/* Appointment summary */}
      <View style={{
        backgroundColor: colors.bgCard,
        borderRadius: radii.lg,
        padding: spacing.lg,
        marginBottom: spacing.lg,
      }}>
        <Text style={{ color: colors.textSecondary, fontSize: typography.sm, marginBottom: spacing.xs }}>
          {t("clientPayment.depositFor")}
        </Text>
        <Text style={{ color: colors.textPrimary, fontSize: typography.xl, fontWeight: typography.bold }}>
          {artist?.displayName ?? t("clientPayment.yourAppointment")}
        </Text>
        {appt?.depositAmount != null && appt.depositAmount > 0 && (
          <Text style={{ color: colors.accent, fontSize: typography.h3, fontWeight: typography.extrabold, marginTop: spacing.sm }}>
            {formatMoney(appt.depositAmount, appt.currency)}
          </Text>
        )}
      </View>

      {/* Error state */}
      {error && (
        <View style={{
          backgroundColor: colors.errorBg, borderRadius: radii.md,
          padding: spacing.md, marginBottom: spacing.lg,
        }}>
          <Text style={{ color: colors.error, fontSize: typography.sm }}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={initSheet} style={{ marginTop: spacing.sm }}>
            <Text style={{ color: colors.accent, fontSize: typography.sm, fontWeight: typography.semibold }}>
              {t("common.retry")}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Pay button */}
      {loading ? (
        <View style={{ alignItems: "center", marginTop: spacing.xxl }}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={{ color: colors.textSecondary, marginTop: spacing.md, fontSize: typography.sm }}>
            {t("clientPayment.preparing")}
          </Text>
        </View>
      ) : (
        <TouchableOpacity
          testID="stripe-pay-button"
          onPress={handlePay}
          disabled={!ready || paying}
          accessibilityRole="button"
          accessibilityLabel={t("clientPayment.payDepositA11y", { amount: formatMoney(appt?.depositAmount, appt?.currency) })}
          style={{
            backgroundColor: ready ? colors.primary : colors.bgBorder,
            borderRadius: radii.lg,
            padding: spacing.lg,
            alignItems: "center",
          }}
        >
          {paying ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ color: "#fff", fontSize: typography.lg, fontWeight: typography.bold }}>
              {t("clientPayment.payDeposit")}
            </Text>
          )}
        </TouchableOpacity>
      )}

      <Text style={{
        color: colors.textTertiary, fontSize: typography.xs,
        textAlign: "center", marginTop: spacing.lg,
      }}>
        {t("clientPayment.secureNote")}
      </Text>
      <Text style={{
        color: colors.textSecondary, fontSize: typography.sm,
        textAlign: "center", marginTop: spacing.sm, lineHeight: 18,
      }}>
        {(artist?.cancellationWindowHours ?? DEFAULT_CANCELLATION_HOURS) === 0
          ? t("cancellation.policyNone")
          : t("cancellation.policyLineNoDate", { hours: artist?.cancellationWindowHours ?? DEFAULT_CANCELLATION_HOURS })}
      </Text>
    </View>
  );
}

// ─── Screen wrapper with StripeProvider ───────────────────────────────────────

export default function PaymentScreen() {
  const { t } = useTranslation();
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();

  const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

  return (
    <StripeProvider publishableKey={publishableKey} merchantIdentifier="merchant.com.inkflow">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBase }}>
        {/* Header */}
        <View style={{
          flexDirection: "row", alignItems: "center",
          paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
          borderBottomWidth: 1, borderBottomColor: colors.bgBorder,
        }}>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginRight: spacing.md }}>
            <Text style={{ color: colors.textSecondary, fontSize: typography.md }}>{t("clientPayment.back")}</Text>
          </TouchableOpacity>
          <Text style={{ color: colors.textPrimary, fontSize: typography.xl, fontWeight: typography.bold }}>
            {t("clientPayment.payDeposit")}
          </Text>
        </View>

        <PaymentForm appointmentId={appointmentId} />
      </SafeAreaView>
    </StripeProvider>
  );
}
