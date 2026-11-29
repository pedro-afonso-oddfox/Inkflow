/**
 * CLIENT APPOINTMENTS SCREEN
 *
 * Shows the client's pending and confirmed appointments.
 */

import React from "react";
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, Badge, Card, Button, EmptyState } from "@components/ui";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { useQuery } from "@tanstack/react-query";
import { getClientAppointments } from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { AppointmentRequest, AppointmentStatus } from "@/types/models";
import { format } from "date-fns";

const STATUS_INFO: Record<string, { label: string; variant: "success" | "warning" | "error" | "neutral" | "info" }> = {
  [AppointmentStatus.REQUESTED]: { label: "Pending", variant: "warning" },
  [AppointmentStatus.CONFIRMED]: { label: "Confirmed ✓", variant: "success" },
  [AppointmentStatus.DEPOSIT_PAID]: { label: "Deposit Paid", variant: "success" },
  [AppointmentStatus.COMPLETED]: { label: "Completed", variant: "neutral" },
  [AppointmentStatus.CANCELLED_BY_ARTIST]: { label: "Cancelled", variant: "error" },
  [AppointmentStatus.CANCELLED_BY_CLIENT]: { label: "Cancelled", variant: "error" },
};

export default function ClientAppointmentsScreen() {
  const client = useAuthStore(selectClientProfile);

  const { data: appointments, isLoading, refetch, isRefetching } = useQuery({
    queryKey: queryKeys.myAppointments(client?.id ?? ""),
    queryFn: () => getClientAppointments(client!.id),
    enabled: !!client?.id,
  });

  const upcoming = appointments?.filter((a) =>
    [AppointmentStatus.REQUESTED, AppointmentStatus.CONFIRMED, AppointmentStatus.DEPOSIT_PAID].includes(a.status)
  ) ?? [];

  const past = appointments?.filter((a) =>
    [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED_BY_ARTIST, AppointmentStatus.CANCELLED_BY_CLIENT].includes(a.status)
  ) ?? [];

  function renderAppointment({ item: appt }: { item: AppointmentRequest }) {
    const statusInfo = STATUS_INFO[appt.status] ?? { label: appt.status, variant: "neutral" as const };
    return (
      <TouchableOpacity
        onPress={() => router.push(`/(client)/appointments/${appt.id}` as any)}
        style={{ backgroundColor: "#1C1A18", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "#34302B", marginBottom: 10 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700", flex: 1, marginRight: 8 }} numberOfLines={1}>
            {appt.tattooDescription.substring(0, 40)}...
          </Text>
          <Badge label={statusInfo.label} variant={statusInfo.variant} size="sm" dot />
        </View>
        <Text style={{ color: "#A39C90", fontSize: 13 }}>📍 {appt.bodyPlacement}</Text>
        <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 4 }}>
          Requested {format(appt.createdAt, "MMM d, yyyy")}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["top"]}>
      <View style={{ padding: 16 }}>
        <Text style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 4 }}>My Appointments</Text>
        <Text style={{ color: "#A39C90", fontSize: 13 }}>Track your tattoo journey</Text>
      </View>

      <FlatList
        data={[...upcoming, ...past]}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F07A66" />}
        ListHeaderComponent={
          upcoming.length > 0 ? (
            <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
              Upcoming ({upcoming.length})
            </Text>
          ) : null
        }
        ListEmptyComponent={
          isLoading ? null : (
            <EmptyState
              emoji="🎨"
              title="No appointments yet"
              subtitle="Browse artists and request your first tattoo appointment!"
              actionLabel="Explore Artists"
              onAction={() => router.push("/(public)/explore")}
            />
          )
        }
        renderItem={renderAppointment}
      />
    </SafeAreaView>
  );
}
