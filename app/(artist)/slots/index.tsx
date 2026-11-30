/**
 * ARTIST SLOTS SCREEN
 *
 * Shows all availability slots and incoming requests.
 * Artist can confirm/reject requests from here.
 */

import React, { useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, Badge, Button, EmptyState } from "@components/ui";
import { SlotCard } from "@components/artist/SlotCard";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useArtistSlots, useAppointmentRequests, useConfirmAppointment } from "@hooks/useSlots";
import { useGamification } from "@hooks/useGamification";
import { AppointmentStatus, SlotStatus } from "@/types/models";
import { format } from "date-fns";
import { updateAppointmentStatus, updateSlot } from "@services/firebase/firestore";
import { showLocalNotification } from "@services/notifications";

type FilterKey = "all" | "available" | "pending" | "booked";

export default function SlotsScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const [filter, setFilter] = useState<FilterKey>("all");
  const { data: slots, isLoading, refetch, isRefetching } = useArtistSlots(artist?.id);
  const { data: requests, refetch: refetchRequests } = useAppointmentRequests(artist?.id);
  const confirmMutation = useConfirmAppointment();
  const { award } = useGamification();

  const FILTERS: { key: FilterKey; label: string }[] = [
    { key: "all", label: "All" },
    { key: "available", label: "Available" },
    { key: "pending", label: "Requests" },
    { key: "booked", label: "Booked" },
  ];

  const filteredSlots = slots?.filter((s) => {
    if (filter === "all") return true;
    return s.status === filter;
  }) ?? [];

  const pendingRequests = requests?.filter(
    (r) => r.status === AppointmentStatus.REQUESTED
  ) ?? [];

  const handleConfirm = async (requestId: string, slotId: string, clientName: string) => {
    Alert.alert(
      "Confirm Appointment",
      `Confirm booking with ${clientName}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          style: "default",
          onPress: async () => {
            try {
              await confirmMutation.mutateAsync({ requestId, artistId: artist!.id, slotId });
              // Award XP to the artist for confirming
              award("COMPLETE_APPOINTMENT");
              // Notify the client their booking is confirmed
              // (in production a Cloud Function sends this to the client's device)
              showLocalNotification(
                "Booking Confirmed! 🎉",
                `${artist!.displayName} confirmed your appointment.`,
                { type: "booking_confirmed" }
              );
              Alert.alert("✅ Confirmed!", `${clientName}'s appointment is confirmed.`);
              refetch();
              refetchRequests();
            } catch {
              Alert.alert("Error", "Could not confirm. Please try again.");
            }
          },
        },
      ]
    );
  };

  const handleReject = async (requestId: string, slotId: string) => {
    Alert.alert("Decline Request", "Are you sure you want to decline this request?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Decline",
        style: "destructive",
        onPress: async () => {
          await updateAppointmentStatus(requestId, AppointmentStatus.CANCELLED_BY_ARTIST);
          await updateSlot(slotId, { status: SlotStatus.AVAILABLE });
          refetchRequests();
          refetch();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 }}>
        <Text style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800" }}>
          My Slots
        </Text>
        <Button variant="primary" size="sm" onPress={() => router.push("/(artist)/slots/new")}>
          + New Slot
        </Button>
      </View>

      {/* Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 12, alignItems: "center" }}
      >
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 20,
              borderWidth: 1.5,
              borderColor: filter === f.key ? "#E8553F" : "#34302B",
              backgroundColor: filter === f.key ? "#3A1D17" : "transparent",
            }}
          >
            <Text style={{ color: filter === f.key ? "#F2A595" : "#A39C90", fontSize: 13, fontWeight: "600" }}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); refetchRequests(); }} tintColor="#F07A66" />}
        contentContainerStyle={{ padding: 16, paddingTop: 0 }}
      >
        {/* Pending requests section — always shown at top */}
        {pendingRequests.length > 0 && (filter === "all" || filter === "pending") && (
          <View style={{ marginBottom: 24 }}>
            <Text style={{ color: "#f59e0b", fontSize: 14, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
              🔔 {pendingRequests.length} Request{pendingRequests.length !== 1 ? "s" : ""} Awaiting Response
            </Text>
            {pendingRequests.map((req) => (
              <View
                key={req.id}
                style={{ backgroundColor: "#1C1A18", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "#f59e0b33", marginBottom: 10 }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <Avatar uri={req.clientAvatarUrl} name={req.clientName} size="md" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>
                      {req.clientName}
                    </Text>
                    <Text style={{ color: "#A39C90", fontSize: 12 }}>
                      {format(req.createdAt, "MMM d, h:mm a")}
                    </Text>
                  </View>
                  <Badge label="New" variant="warning" size="sm" dot />
                </View>
                <Text style={{ color: "#A39C90", fontSize: 13, lineHeight: 20, marginBottom: 8 }}>
                  📍 {req.bodyPlacement}
                </Text>
                <Text style={{ color: "#A39C90", fontSize: 13, lineHeight: 20, marginBottom: 14 }} numberOfLines={3}>
                  {req.tattooDescription}
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button
                    variant="primary"
                    size="sm"
                    style={{ flex: 1 }}
                    isLoading={confirmMutation.isPending}
                    onPress={() => handleConfirm(req.id, req.slotId, req.clientName)}
                  >
                    ✅ Confirm
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    style={{ flex: 1 }}
                    onPress={() => handleReject(req.id, req.slotId)}
                  >
                    ✕ Decline
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => router.push("/(artist)/inbox/index")}
                  >
                    💬
                  </Button>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Slots list */}
        <Text style={{ color: "#A39C90", fontSize: 14, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
          Slots
        </Text>
        {filteredSlots.length === 0 ? (
          <EmptyState
            emoji="📅"
            title="No slots yet"
            subtitle="Create available time slots so clients can book appointments with you."
            actionLabel="Create a Slot"
            onAction={() => router.push("/(artist)/slots/new")}
          />
        ) : (
          filteredSlots.map((slot) => (
            <SlotCard key={slot.id} slot={slot} showLocation />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
