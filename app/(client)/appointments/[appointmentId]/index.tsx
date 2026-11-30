/**
 * APPOINTMENT DETAIL SCREEN
 *
 * 📚 LESSON: Three real features come together here:
 *
 * 1. Reference images — displayed in a horizontal scroll
 * 2. Session reminder — when the appointment is confirmed and has a slot
 *    with a startTime, we schedule a local notification for 60 minutes before.
 *    `useEffect` watches the appointment status and schedules it once.
 * 3. Cancel — updates the appointment status to CANCELLED and restores the
 *    slot to AVAILABLE.
 * 4. Review — when the appointment is COMPLETED and not yet reviewed,
 *    a star-rating + comment form appears at the bottom.
 */

import React, { useEffect, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Alert, Image, FlatList,
  Dimensions, TextInput, ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge, Card, Button, Avatar } from "@components/ui";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getClientAppointments, updateAppointmentStatus, updateSlot, getSlot,
  createReview, hasClientReviewedAppointment,
} from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { AppointmentStatus, SlotStatus, TattooStyle } from "@/types/models";
import { scheduleSessionReminder } from "@services/notifications";
import { format } from "date-fns";
import { formatMoney } from "@utils/money";
import { shouldRefundDeposit, refundDeadline, DEFAULT_CANCELLATION_HOURS } from "@utils/cancellation";
import { formatTattooSize } from "@utils/units";
import { dateLocale } from "@utils/dateLocale";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const STATUS_VARIANTS: Record<string, "success" | "warning" | "error" | "neutral" | "info"> = {
  [AppointmentStatus.REQUESTED]: "warning",
  [AppointmentStatus.CONFIRMED]: "success",
  [AppointmentStatus.DEPOSIT_PAID]: "success",
  [AppointmentStatus.COMPLETED]: "info",
  [AppointmentStatus.CANCELLED_BY_CLIENT]: "error",
  [AppointmentStatus.CANCELLED_BY_ARTIST]: "error",
  [AppointmentStatus.NO_SHOW]: "error",
};

const STAR_LABEL_KEYS = [
  "",
  "clientAppointments.stars.poor",
  "clientAppointments.stars.fair",
  "clientAppointments.stars.good",
  "clientAppointments.stars.great",
  "clientAppointments.stars.amazing",
];

export default function AppointmentDetailScreen() {
  const { t } = useTranslation();
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  const client = useAuthStore(selectClientProfile);
  const queryClient = useQueryClient();

  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [comment, setComment] = useState("");
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const { data: appointments } = useQuery({
    queryKey: queryKeys.myAppointments(client?.id ?? ""),
    queryFn: () => getClientAppointments(client!.id),
    enabled: !!client?.id,
  });

  const appt = appointments?.find((a) => a.id === appointmentId);

  const { data: slot } = useQuery({
    queryKey: ["slot", appt?.slotId],
    queryFn: () => getSlot(appt!.slotId),
    enabled: !!appt?.slotId,
  });

  // Check if the client already left a review for this appointment
  const { data: alreadyReviewed } = useQuery({
    queryKey: ["reviewCheck", client?.id, appointmentId],
    queryFn: () => hasClientReviewedAppointment(client!.id, appointmentId),
    enabled: !!client?.id && !!appointmentId && appt?.status === AppointmentStatus.COMPLETED,
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await updateAppointmentStatus(appointmentId, AppointmentStatus.CANCELLED_BY_CLIENT);
      if (appt?.slotId) {
        await updateSlot(appt.slotId, { status: SlotStatus.AVAILABLE });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.myAppointments(client!.id) });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      createReview({
        artistId: appt!.artistId,
        clientId: client!.id,
        clientName: client!.displayName,
        clientAvatarUrl: client!.avatarUrl,
        appointmentId,
        rating,
        comment: comment.trim(),
        tattooStyle: appt!.tattooStyle ?? null,
        bodyPlacement: appt!.bodyPlacement ?? null,
        isPublic: true,
      }),
    onSuccess: () => {
      setReviewSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ["reviewCheck", client?.id, appointmentId] });
      Alert.alert(t("clientAppointments.reviewThanksTitle"), t("clientAppointments.reviewThanksBody"));
    },
    onError: () => {
      Alert.alert(t("clientAppointments.errorTitle"), t("clientAppointments.reviewError"));
    },
  });

  // Schedule a session reminder once when the appointment is confirmed
  useEffect(() => {
    if (appt?.status === AppointmentStatus.CONFIRMED && slot?.startTime) {
      scheduleSessionReminder(slot.startTime, t("clientAppointments.yourArtist")).catch(() => {});
    }
  }, [appt?.status, slot?.startTime]);

  const handleCancel = () => {
    Alert.alert(
      t("clientAppointments.cancelConfirmTitle"),
      appt?.depositPaid && appt.depositAmount
        ? `${t("clientAppointments.cancelConfirmBody")}\n\n${t(
            shouldRefundDeposit({ cancelledBy: "client", sessionStart: slot?.startTime, windowHours: appt.cancellationWindowHours })
              ? "cancellation.cancelRefund"
              : "cancellation.cancelNoRefund",
            { amount: formatMoney(appt.depositAmount, appt.currency) }
          )}`
        : t("clientAppointments.cancelConfirmBody"),
      [
        { text: t("clientAppointments.keepIt"), style: "cancel" },
        {
          text: t("clientAppointments.cancelAppointment"),
          style: "destructive",
          onPress: () => cancelMutation.mutate(),
        },
      ]
    );
  };

  if (!appt) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#A39C90" }}>{t("clientAppointments.loadingAppointment")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isActive = (
    appt.status === AppointmentStatus.REQUESTED ||
    appt.status === AppointmentStatus.CONFIRMED ||
    appt.status === AppointmentStatus.DEPOSIT_PAID
  );

  const isConfirmed =
    appt.status === AppointmentStatus.CONFIRMED ||
    appt.status === AppointmentStatus.DEPOSIT_PAID;

  const isCompleted = appt.status === AppointmentStatus.COMPLETED;
  const canReview = isCompleted && !alreadyReviewed && !reviewSubmitted;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 20 }}>
          <Text style={{ color: "#F07A66", fontSize: 16 }}>{t("clientAppointments.back")}</Text>
        </TouchableOpacity>

        <Text style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 4 }}>
          {t("clientAppointments.detailsTitle")}
        </Text>
        <Text style={{ color: "#8A8378", fontSize: 12, marginBottom: 20 }}>
          {t("clientAppointments.requestedOn", { date: format(appt.createdAt, "d MMMM yyyy", { locale: dateLocale() }) })}
        </Text>

        {/* Status */}
        <Card style={{ marginBottom: 16 }}>
          <Text style={{ color: "#A39C90", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
            {t("clientAppointments.statusLabel")}
          </Text>
          <Badge
            label={t(`clientAppointments.statusFull.${appt.status}`, {
              defaultValue: appt.status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
            })}
            variant={STATUS_VARIANTS[appt.status] ?? "neutral"}
            size="md"
            dot
          />
          {isConfirmed && slot?.startTime && (
            <Text style={{ color: "#10b981", fontSize: 12, marginTop: 8 }}>
              {t("clientAppointments.reminderSet")}
            </Text>
          )}
        </Card>

        {/* Slot info */}
        {slot && (
          <Card style={{ marginBottom: 16 }}>
            <Text style={{ color: "#A39C90", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              {t("clientAppointments.sessionDateTime")}
            </Text>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>
              {format(slot.startTime, "EEEE, d MMMM yyyy", { locale: dateLocale() })}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 13, marginTop: 2 }}>
              {format(slot.startTime, "p", { locale: dateLocale() })} – {format(slot.endTime, "p", { locale: dateLocale() })}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 13, marginTop: 4 }}>
              📍 {slot.location.studioName ? `${slot.location.studioName} · ` : ""}{slot.location.city}, {slot.location.country}
            </Text>
          </Card>
        )}

        {/* Tattoo idea */}
        <Card style={{ marginBottom: 16 }}>
          <Text style={{ color: "#A39C90", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
            {t("clientAppointments.yourIdea")}
          </Text>
          <Text style={{ color: "#EDE6DA", fontSize: 14, lineHeight: 22 }}>{appt.tattooDescription}</Text>
          <Text style={{ color: "#A39C90", fontSize: 13, marginTop: 6 }}>📍 {appt.bodyPlacement}</Text>
          {formatTattooSize(appt) && (
            <Text style={{ color: "#A39C90", fontSize: 13, marginTop: 2 }}>📏 {formatTattooSize(appt)}</Text>
          )}
          {appt.budget && (
            <Text style={{ color: "#A39C90", fontSize: 13, marginTop: 2 }}>💰 {t("clientAppointments.budget", { amount: formatMoney(appt.budget, appt.currency) })}</Text>
          )}
        </Card>

        {/* Reference images */}
        {appt.referenceImageUrls.length > 0 && (
          <Card style={{ marginBottom: 16 }}>
            <Text style={{ color: "#A39C90", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
              {t("clientAppointments.referenceImages")}
            </Text>
            <FlatList
              data={appt.referenceImageUrls}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(uri) => uri}
              contentContainerStyle={{ gap: 8 }}
              renderItem={({ item: uri }) => (
                <Image
                  source={{ uri }}
                  style={{ width: 100, height: 100, borderRadius: 10, backgroundColor: "#26231F" }}
                  resizeMode="cover"
                />
              )}
            />
          </Card>
        )}

        {/* Artist's response */}
        {appt.artistNotes ? (
          <Card style={{ marginBottom: 16, borderColor: "#E8553F33" }}>
            <Text style={{ color: "#F07A66", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              {t("clientAppointments.artistResponse")}
            </Text>
            <Text style={{ color: "#EDE6DA", fontSize: 14, lineHeight: 22 }}>{appt.artistNotes}</Text>
          </Card>
        ) : null}

        {/* Deposit info */}
        {appt.depositAmount && (
          <Card style={{ marginBottom: 16 }}>
            <Text style={{ color: "#A39C90", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              {t("clientAppointments.deposit")}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: appt.depositPaid ? 0 : 12 }}>
              <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>
                {formatMoney(appt.depositAmount, appt.currency)}
              </Text>
              <Badge label={appt.depositPaid ? t("clientAppointments.paid") : t("clientAppointments.due")} variant={appt.depositPaid ? "success" : "warning"} size="sm" />
            </View>
            {!appt.depositPaid && appt.status === "confirmed" && (
              <TouchableOpacity
                testID="pay-deposit-button"
                onPress={() => router.push(`/(client)/appointments/${appointmentId}/payment` as any)}
                accessibilityRole="button"
                accessibilityLabel={t("clientAppointments.payDepositA11y", { amount: formatMoney(appt.depositAmount, appt.currency) })}
                style={{
                  backgroundColor: "#C8402B",
                  borderRadius: 10,
                  paddingVertical: 10,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "700" }}>
                  {t("clientAppointments.payDeposit", { amount: formatMoney(appt.depositAmount, appt.currency) })}
                </Text>
              </TouchableOpacity>
            )}
          </Card>
        )}

        {/* ── Healing diary ─────────────────────────────────────── */}
        {isCompleted && (
          <Button
            variant="primary"
            size="md"
            fullWidth
            onPress={() => router.push(`/(client)/healing/${appointmentId}` as any)}
            style={{ marginBottom: 16 }}
          >
            {t("healing.open")}
          </Button>
        )}

        {/* ── Deposit cancellation policy / refund outcome ─────────── */}
        {appt.depositPaid && (
          <Text style={{ color: appt.refundStatus === "failed" ? "#ef4444" : "#8A8378", fontSize: 13, lineHeight: 19, marginBottom: 16 }}>
            {appt.refundStatus === "refunded"
              ? t("cancellation.refunded")
              : appt.refundStatus === "not_refundable"
              ? t("cancellation.notRefundable")
              : appt.refundStatus === "failed"
              ? t("cancellation.refundFailed")
              : (appt.cancellationWindowHours ?? DEFAULT_CANCELLATION_HOURS) === 0
              ? t("cancellation.policyNone")
              : slot?.startTime
              ? t("cancellation.policyLine", {
                  date: format(refundDeadline(slot.startTime, appt.cancellationWindowHours ?? DEFAULT_CANCELLATION_HOURS)!, "d MMM, p", { locale: dateLocale() }),
                })
              : t("cancellation.policyLineNoDate", { hours: appt.cancellationWindowHours ?? DEFAULT_CANCELLATION_HOURS })}
          </Text>
        )}

        {/* ── Review section ───────────────────────────────────────── */}
        {isCompleted && (alreadyReviewed || reviewSubmitted) && (
          <Card style={{ marginBottom: 16, borderColor: "#10b98133" }}>
            <Text style={{ color: "#10b981", fontSize: 14, fontWeight: "700", textAlign: "center" }}>
              {t("clientAppointments.reviewSubmitted")}
            </Text>
          </Card>
        )}

        {canReview && (
          <Card style={{ marginBottom: 16, borderColor: "#E8553F33" }}>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700", marginBottom: 4 }}>
              {t("clientAppointments.reviewTitle")}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 13, marginBottom: 16 }}>
              {t("clientAppointments.reviewSubtitle")}
            </Text>

            {/* Star picker */}
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, marginBottom: 8 }}>
              {([1, 2, 3, 4, 5] as const).map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)}>
                  <Text style={{ fontSize: 36, opacity: star <= rating ? 1 : 0.25 }}>⭐</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={{ color: "#f59e0b", fontSize: 14, fontWeight: "700", textAlign: "center", marginBottom: 16 }}>
              {t(STAR_LABEL_KEYS[rating])}
            </Text>

            {/* Comment */}
            <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, borderWidth: 1, borderColor: "#34302B", padding: 12, marginBottom: 16 }}>
              <TextInput
                value={comment}
                onChangeText={setComment}
                placeholder={t("clientAppointments.reviewPlaceholder")}
                placeholderTextColor="#8A8378"
                multiline
                numberOfLines={4}
                style={{ color: "#EDE6DA", fontSize: 14, minHeight: 80, textAlignVertical: "top" }}
              />
            </View>

            <Button
              variant="primary"
              size="md"
              fullWidth
              isLoading={reviewMutation.isPending}
              onPress={() => reviewMutation.mutate()}
            >
              {t("clientAppointments.submitReview")} ⭐
            </Button>
          </Card>
        )}

        {/* Actions */}
        <Button
          variant="secondary"
          size="md"
          fullWidth
          onPress={() => router.push("/(client)/messages")}
          style={{ marginBottom: 12 }}
        >
          💬 {t("clientAppointments.messageArtist")}
        </Button>

        {isActive && (
          <Button
            variant="ghost"
            size="md"
            fullWidth
            isLoading={cancelMutation.isPending}
            onPress={handleCancel}
          >
            {t("clientAppointments.cancelAppointment")}
          </Button>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
