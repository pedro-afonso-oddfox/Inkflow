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
import { formatMoney } from "@utils/money";
import { formatTattooSize } from "@utils/units";

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; variant: "warning" | "success" | "info" | "danger" | "default" }
> = {
  [AppointmentStatus.REQUESTED]:          { label: "Pending",    variant: "warning" },
  [AppointmentStatus.CONFIRMED]:          { label: "Confirmed",  variant: "success" },
  [AppointmentStatus.DEPOSIT_PAID]:       { label: "Dep. Paid",  variant: "success" },
  [AppointmentStatus.COMPLETED]:          { label: "Done",       variant: "info"    },
  [AppointmentStatus.CANCELLED_BY_ARTIST]:{ label: "Cancelled",  variant: "danger"  },
  [AppointmentStatus.CANCELLED_BY_CLIENT]:{ label: "Cancelled",  variant: "danger"  },
  [AppointmentStatus.NO_SHOW]:            { label: "No-show",    variant: "danger"  },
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
    Alert.alert("Confirm Appointment", `Confirm booking with ${req.clientName}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Confirm",
        onPress: async () => {
          try {
            await confirmMutation.mutateAsync({
              requestId: req.id,
              artistId: artist!.id,
              slotId: req.slotId,
            });
            updateBookingStreak(artist!.id);
            showLocalNotification(
              "Booking Confirmed! 🎉",
              `${artist!.displayName} confirmed your appointment.`,
              { type: "booking_confirmed" }
            );
            refetch();
            Alert.alert("✅ Confirmed!", `${req.clientName}'s appointment is confirmed.`);
          } catch {
            Alert.alert("Error", "Could not confirm. Please try again.");
          }
        },
      },
    ]);
  };

  const handleComplete = () => {
    if (!req) return;
    Alert.alert("Mark as Complete", `Mark this session with ${req.clientName} as done?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Complete",
        onPress: async () => {
          try {
            await updateAppointmentStatus(req.id, AppointmentStatus.COMPLETED);
            award("COMPLETE_APPOINTMENT");
            awardClient(req.clientId, "COMPLETE_SESSION", artist!.id);
            refetch();
            Alert.alert("🎨 Session Complete!", "Great work! XP has been awarded.");
          } catch {
            Alert.alert("Error", "Could not mark as complete. Please try again.");
          }
        },
      },
    ]);
  };

  const handleDecline = () => {
    if (!req) return;
    Alert.alert("Decline Request", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Decline",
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
          <Text style={{ color: "#F07A66", fontSize: 16 }}>← Back</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#8A8378" }}>{isLoading ? "Loading…" : "Appointment not found."}</Text>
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
          <Text style={{ color: "#F07A66", fontSize: 16 }}>← Back</Text>
        </TouchableOpacity>
        <Badge label={meta.label} variant={meta.variant} size="sm" />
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
              Requested {format(req.createdAt, "MMM d, yyyy · h:mm a")}
            </Text>
          </View>
        </View>

        {/* Slot date/time */}
        {slot && (
          <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#34302B" }}>
            <Text style={{ color: "#F07A66", fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
              Scheduled Slot
            </Text>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>
              {format(slot.startTime, "EEEE, MMMM d, yyyy")}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 14, marginTop: 2 }}>
              {format(slot.startTime, "h:mm a")} – {format(slot.endTime, "h:mm a")}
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
            Tattoo Details
          </Text>
          <Row label="Description"   value={req.tattooDescription} />
          <Row label="Style"         value={req.tattooStyle} />
          <Row label="Placement"     value={req.bodyPlacement} />
          <Row label="Est. Size"     value={formatTattooSize(req)} />
          <Row label="Budget"        value={req.budget ? formatMoney(req.budget, req.currency) : null} />
          <Row label="Client Notes"  value={req.clientNotes} />
        </View>

        {/* Artist private notes */}
        {req.artistNotes ? (
          <View style={{ backgroundColor: "#1C1A18", borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#34302B" }}>
            <Text style={{ color: "#F07A66", fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              My Notes (private)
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
                ✅ Confirm Appointment
              </Button>
              <Button
                variant="danger"
                size="lg"
                fullWidth
                onPress={handleDecline}
              >
                ✕ Decline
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
              🎨 Mark as Complete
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
            💬 Message Client
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
