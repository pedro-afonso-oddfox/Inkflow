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
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";
import { updateAppointmentStatus, updateSlot } from "@services/firebase/firestore";
import { showLocalNotification } from "@services/notifications";

type FilterKey = "all" | "available" | "pending" | "booked";

export default function SlotsScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const [filter, setFilter] = useState<FilterKey>("all");
  const { data: slots, isLoading, refetch, isRefetching } = useArtistSlots(artist?.id);
  const { data: requests, refetch: refetchRequests } = useAppointmentRequests(artist?.id);
  const confirmMutation = useConfirmAppointment();
  const { award } = useGamification();

  const FILTERS: { key: FilterKey; label: string }[] = [
    { key: "all", label: t("artistSlots.filters.all") },
    { key: "available", label: t("artistSlots.filters.available") },
    { key: "pending", label: t("artistSlots.filters.requests") },
    { key: "booked", label: t("artistSlots.filters.booked") },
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
      t("artistAppointments.confirmTitle"),
      t("artistAppointments.confirmBody", { name: clientName }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.confirm"),
          style: "default",
          onPress: async () => {
            try {
              await confirmMutation.mutateAsync({ requestId, artistId: artist!.id, slotId });
              // Award XP to the artist for confirming
              award("COMPLETE_APPOINTMENT");
              // Notify the client their booking is confirmed
              // (in production a Cloud Function sends this to the client's device)
              showLocalNotification(
                `${t("artistAppointments.notifConfirmedTitle")} 🎉`,
                t("artistAppointments.notifConfirmedBody", { name: artist!.displayName }),
                { type: "booking_confirmed" }
              );
              Alert.alert(`✅ ${t("artistAppointments.confirmedTitle")}`, t("artistAppointments.confirmedBody", { name: clientName }));
              refetch();
              refetchRequests();
            } catch {
              Alert.alert(t("artistAppointments.errorTitle"), t("artistAppointments.confirmError"));
            }
          },
        },
      ]
    );
  };

  const handleReject = async (requestId: string, slotId: string) => {
    Alert.alert(t("artistAppointments.declineTitle"), t("artistAppointments.declineBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("artistAppointments.declineAction"),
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
        <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800" }}>
          {t("artistSlots.title")}
        </Text>
        <Button variant="primary" size="sm" onPress={() => router.push("/(artist)/slots/new")}>
          {t("artistSlots.newSlotButton")}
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
          <TouchableOpacity accessibilityRole="button"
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
              🔔 {t("artistSlots.pendingHeader", { count: pendingRequests.length })}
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
                      {format(req.createdAt, "d MMM, p", { locale: dateLocale() })}
                    </Text>
                  </View>
                  <Badge label={t("artistSlots.newBadge")} variant="warning" size="sm" dot />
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
                    ✅ {t("common.confirm")}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    style={{ flex: 1 }}
                    onPress={() => handleReject(req.id, req.slotId)}
                  >
                    ✕ {t("artistAppointments.declineAction")}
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
          {t("artistSlots.slotsHeading")}
        </Text>
        {filteredSlots.length === 0 ? (
          <EmptyState
            emoji="📅"
            title={t("artistSlots.emptyTitle")}
            subtitle={t("artistSlots.emptySubtitle")}
            actionLabel={t("artistSlots.emptyAction")}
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
