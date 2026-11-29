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

// ─── Inner component (needs StripeProvider ancestor) ──────────────────────────

function PaymentForm({ appointmentId }: { appointmentId: string }) {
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
        merchantDisplayName: "InkFlow",
        allowsDelayedPaymentMethods: false,
      });

      if (initError) throw new Error(initError.message);
      setReady(true);
    } catch (err: any) {
      setError(err?.message ?? "Failed to initialize payment");
    } finally {
      setLoading(false);
    }
  }, [appointmentId, initPaymentSheet]);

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
          Alert.alert("Payment failed", payError.message);
        }
      } else {
        if (client?.id) {
          queryClient.invalidateQueries({ queryKey: queryKeys.myAppointments(client.id) });
        }
        Alert.alert(
          "Payment successful! 🎉",
          "Your deposit has been received. The artist has been notified.",
          [{ text: "OK", onPress: () => router.back() }]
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
          Deposit for
        </Text>
        <Text style={{ color: colors.textPrimary, fontSize: typography.xl, fontWeight: typography.bold }}>
          {artist?.displayName ?? "Your appointment"}
        </Text>
        {appt?.depositAmount != null && appt.depositAmount > 0 && (
          <Text style={{ color: colors.primary, fontSize: typography.h3, fontWeight: typography.extrabold, marginTop: spacing.sm }}>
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
          <TouchableOpacity onPress={initSheet} style={{ marginTop: spacing.sm }}>
            <Text style={{ color: colors.primary, fontSize: typography.sm, fontWeight: typography.semibold }}>
              Try again
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Pay button */}
      {loading ? (
        <View style={{ alignItems: "center", marginTop: spacing.xxl }}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={{ color: colors.textSecondary, marginTop: spacing.md, fontSize: typography.sm }}>
            Preparing payment…
          </Text>
        </View>
      ) : (
        <TouchableOpacity
          testID="stripe-pay-button"
          onPress={handlePay}
          disabled={!ready || paying}
          accessibilityRole="button"
          accessibilityLabel={`Pay ${formatMoney(appt?.depositAmount, appt?.currency)} deposit`}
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
              Pay Deposit
            </Text>
          )}
        </TouchableOpacity>
      )}

      <Text style={{
        color: colors.textTertiary, fontSize: typography.xs,
        textAlign: "center", marginTop: spacing.lg,
      }}>
        Payments are processed securely by Stripe.{"\n"}
        Your card details are never stored on our servers.
      </Text>
    </View>
  );
}

// ─── Screen wrapper with StripeProvider ───────────────────────────────────────

export default function PaymentScreen() {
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
          <TouchableOpacity onPress={() => router.back()} style={{ marginRight: spacing.md }}>
            <Text style={{ color: colors.textSecondary, fontSize: typography.md }}>← Back</Text>
          </TouchableOpacity>
          <Text style={{ color: colors.textPrimary, fontSize: typography.xl, fontWeight: typography.bold }}>
            Pay Deposit
          </Text>
        </View>

        <PaymentForm appointmentId={appointmentId} />
      </SafeAreaView>
    </StripeProvider>
  );
}
