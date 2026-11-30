/**
 * APPOINTMENT DETAIL SCREEN
 *
 * Shows full details for a single appointment request.
 * The artist can confirm, decline, or message the client from here.
 */

import React from "react";
import {
  View,
  Text,
  ScrollView,
  Alert,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Badge, Button } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useConfirmAppointment } from "@hooks/useSlots";
import { useGamification } from "@hooks/useGamification";
import { AppointmentStatus, SlotStatus } from "@/types/models";
import { updateBookingStreak } from "@services/gamification";
import {
  getArtistAppointmentRequests,
  updateAppointmentStatus,
  updateSlot,
  getSlot,
} from "@services/firebase/firestore";
import { showLocalNotification } from "@services/notifications";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
import { formatMoney } from "@utils/money";
import { formatTattooSize } from "@utils/units";

const STATUS_META: Record<
  AppointmentStatus,
  { labelKey: string; variant: "warning" | "success" | "info" | "danger" | "default" }
> = {
  [AppointmentStatus.REQUESTED]:          { labelKey: "artistAppointments.status.pending",    variant: "warning" },
  [AppointmentStatus.CONFIRMED]:          { labelKey: "artistAppointments.status.confirmed",  variant: "success" },
  [AppointmentStatus.DEPOSIT_PAID]:       { labelKey: "artistAppointments.status.depositPaid",  variant: "success" },
  [AppointmentStatus.COMPLETED]:          { labelKey: "artistAppointments.status.done",       variant: "info"    },
  [AppointmentStatus.CANCELLED_BY_ARTIST]:{ labelKey: "artistAppointments.status.cancelled",  variant: "danger"  },
  [AppointmentStatus.CANCELLED_BY_CLIENT]:{ labelKey: "artistAppointments.status.cancelled",  variant: "danger"  },
  [AppointmentStatus.NO_SHOW]:            { labelKey: "artistAppointments.status.noShow",    variant: "danger"  },
};

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (!value && value !== 0) return null;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: "#8A8378", fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 }}>
        {label}
      </Text>
      <Text style={{ color: "#EDE6DA", fontSize: 15 }}>{String(value)}</Text>
    </View>
  );
}

export default function AppointmentDetailScreen() {
  const { t } = useTranslation();
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const confirmMutation = useConfirmAppointment();
  const { award, awardClient } = useGamification();

  // Load the appointment from the cached artist requests list
  const { data: req, isLoading, refetch } = useQuery({
    queryKey: ["appointmentDetail", appointmentId],
    queryFn: async () => {
      const all = await getArtistAppointmentRequests(artist!.id);
      return all.find((r) => r.id === appointmentId) ?? null;
    },
    enabled: !!artist?.id && !!appointmentId,
  });

  const { data: slot } = useQuery({
    queryKey: ["slot", req?.slotId],
    queryFn: () => getSlot(req!.slotId),
    enabled: !!req?.slotId,
  });

  const handleConfirm = () => {
    if (!req) return;
    Alert.alert(t("artistAppointments.confirmTitle"), t("artistAppointments.confirmBody", { name: req.clientName }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.confirm"),
        onPress: async () => {
          try {
            await confirmMutation.mutateAsync({
              requestId: req.id,
              artistId: artist!.id,
              slotId: req.slotId,
            });
            updateBookingStreak(artist!.id);
            showLocalNotification(
              `${t("artistAppointments.notifConfirmedTitle")} 🎉`,
              t("artistAppointments.notifConfirmedBody", { name: artist!.displayName }),
              { type: "booking_confirmed" }
            );
            refetch();
            Alert.alert(`✅ ${t("artistAppointments.confirmedTitle")}`, t("artistAppointments.confirmedBody", { name: req.clientName }));
          } catch {
            Alert.alert(t("artistAppointments.errorTitle"), t("artistAppointments.confirmError"));
          }
        },
      },
    ]);
  };

  const handleComplete = () => {
    if (!req) return;
    Alert.alert(t("artistAppointments.completeTitle"), t("artistAppointments.completeBody", { name: req.clientName }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("artistAppointments.completeAction"),
        onPress: async () => {
          try {
            await updateAppointmentStatus(req.id, AppointmentStatus.COMPLETED);
            award("COMPLETE_APPOINTMENT");
            awardClient(req.clientId, "COMPLETE_SESSION", artist!.id);
            refetch();
            Alert.alert(`🎨 ${t("artistAppointments.completedTitle")}`, t("artistAppointments.completedBody"));
          } catch {
            Alert.alert(t("artistAppointments.errorTitle"), t("artistAppointments.completeError"));
          }
        },
      },
    ]);
  };

  const handleDecline = () => {
    if (!req) return;
    Alert.alert(t("artistAppointments.declineTitle"), t("artistAppointments.declineBodyShort"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("artistAppointments.declineAction"),
        style: "destructive",
        onPress: async () => {
          await updateAppointmentStatus(req.id, AppointmentStatus.CANCELLED_BY_ARTIST);
          // Flash claims have no slot (the date is agreed in messages)
          if (req.slotId) await updateSlot(req.slotId, { status: SlotStatus.AVAILABLE });
          refetch();
        },
      },
    ]);
  };

  if (isLoading || !req) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 16 }}>
          <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#8A8378" }}>{isLoading ? t("common.loading") : t("artistAppointments.notFound")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const meta = STATUS_META[req.status];
  const isPending = req.status === AppointmentStatus.REQUESTED;
  const isConfirmed =
    req.status === AppointmentStatus.CONFIRMED ||
    req.status === AppointmentStatus.DEPOSIT_PAID;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 }}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
        </TouchableOpacity>
        <Badge label={t(meta.labelKey)} variant={meta.variant} size="sm" />
      </View>

      <ScrollView testID="appointment-detail-scroll" contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 40 }}>
        {/* Client */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 24 }}>
          <Avatar uri={req.clientAvatarUrl} name={req.clientName} size="lg" />
          <View>
            <Text style={{ color: "#EDE6DA", fontSize: 20, fontWeight: "800" }}>
              {req.clientName}
            </Text>
            <Text style={{ color: "#8A8378", fontSize: 12 }}>
              {t("artistAppointments.requestedAt", { date: format(req.createdAt, "d MMM yyyy · p", { locale: dateLocale() }) })}
            </Text>
          </View>
        </View>

        {/* Slot date/time */}
        {slot && (
          <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#34302B" }}>
            <Text style={{ color: "#F07A66", fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
              {t("artistAppointments.scheduledSlot")}
            </Text>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>
              {format(slot.startTime, "PPPP", { locale: dateLocale() })}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 14, marginTop: 2 }}>
              {format(slot.startTime, "p", { locale: dateLocale() })} – {format(slot.endTime, "p", { locale: dateLocale() })}
            </Text>
            {slot.location.studioName && (
              <Text style={{ color: "#8A8378", fontSize: 13, marginTop: 4 }}>
                📍 {slot.location.studioName}, {slot.location.city}
              </Text>
            )}
          </View>
        )}

        {/* Tattoo details */}
        <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#34302B" }}>
          <Text style={{ color: "#F07A66", fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            {t("artistAppointments.tattooDetails")}
          </Text>
          <Row label={t("artistAppointments.description")}   value={req.tattooDescription} />
          <Row label={t("artistAppointments.style")}         value={req.tattooStyle ? t(`styleNames.${req.tattooStyle}`, { defaultValue: req.tattooStyle }) : null} />
          <Row label={t("artistAppointments.placement")}     value={req.bodyPlacement} />
          <Row label={t("artistAppointments.estSize")}     value={formatTattooSize(req)} />
          <Row label={t("artistAppointments.budget")}        value={req.budget ? formatMoney(req.budget, req.currency) : null} />
          <Row label={t("artistAppointments.clientNotes")}  value={req.clientNotes} />
        </View>

        {/* Artist private notes */}
        {req.artistNotes ? (
          <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#34302B" }}>
            <Text style={{ color: "#F07A66", fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              {t("artistAppointments.myNotes")}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 14, lineHeight: 20 }}>{req.artistNotes}</Text>
          </View>
        ) : null}

        {/* Actions */}
        <View style={{ gap: 10, marginTop: 8 }}>
          {isPending && (
            <>
              <Button
                testID="confirm-appointment-btn"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={confirmMutation.isPending}
                onPress={handleConfirm}
              >
                ✅ {t("artistAppointments.confirmTitle")}
              </Button>
              <Button
                variant="danger"
                size="lg"
                fullWidth
                onPress={handleDecline}
              >
                ✕ {t("artistAppointments.declineAction")}
              </Button>
            </>
          )}
          {isConfirmed && (
            <Button
              testID="complete-appointment-btn"
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleComplete}
            >
              🎨 {t("artistAppointments.completeTitle")}
            </Button>
          )}
          {req.status === AppointmentStatus.COMPLETED && (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => router.push(`/(artist)/healing/${req.id}` as any)}
            >
              {t("healing.openArtist")}
            </Button>
          )}
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => router.push("/(artist)/inbox/index")}
          >
            💬 {t("artistAppointments.messageClient")}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
