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
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";

const STATUS_INFO: Record<string, { labelKey: string; variant: "success" | "warning" | "error" | "neutral" | "info" }> = {
  [AppointmentStatus.REQUESTED]: { labelKey: "clientAppointments.status.pending", variant: "warning" },
  [AppointmentStatus.CONFIRMED]: { labelKey: "clientAppointments.status.confirmed", variant: "success" },
  [AppointmentStatus.DEPOSIT_PAID]: { labelKey: "clientAppointments.status.depositPaid", variant: "success" },
  [AppointmentStatus.COMPLETED]: { labelKey: "clientAppointments.status.completed", variant: "neutral" },
  [AppointmentStatus.CANCELLED_BY_ARTIST]: { labelKey: "clientAppointments.status.cancelled", variant: "error" },
  [AppointmentStatus.CANCELLED_BY_CLIENT]: { labelKey: "clientAppointments.status.cancelled", variant: "error" },
};

export default function ClientAppointmentsScreen() {
  const { t } = useTranslation();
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
    const statusInfo = STATUS_INFO[appt.status] ?? { labelKey: appt.status, variant: "neutral" as const };
    return (
      <TouchableOpacity accessibilityRole="button"
        onPress={() => router.push(`/(client)/appointments/${appt.id}` as any)}
        style={{ backgroundColor: "#1C1A18", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "#34302B", marginBottom: 10 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700", flex: 1, marginRight: 8 }} numberOfLines={1}>
            {appt.tattooDescription.substring(0, 40)}...
          </Text>
          <Badge label={t(statusInfo.labelKey)} variant={statusInfo.variant} size="sm" dot />
        </View>
        <Text style={{ color: "#A39C90", fontSize: 13 }}>📍 {appt.bodyPlacement}</Text>
        <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 4 }}>
          {t("clientAppointments.requestedOn", { date: format(appt.createdAt, "d MMM yyyy", { locale: dateLocale() }) })}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["top"]}>
      <View style={{ padding: 16 }}>
        <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 4 }}>{t("clientAppointments.title")}</Text>
        <Text style={{ color: "#A39C90", fontSize: 13 }}>{t("clientAppointments.subtitle")}</Text>
      </View>

      <FlatList
        data={[...upcoming, ...past]}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F07A66" />}
        ListHeaderComponent={
          upcoming.length > 0 ? (
            <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
              {t("clientAppointments.upcomingCount", { count: upcoming.length })}
            </Text>
          ) : null
        }
        ListEmptyComponent={
          isLoading ? null : (
            <EmptyState
              emoji="🎨"
              title={t("clientAppointments.emptyTitle")}
              subtitle={t("clientAppointments.emptySubtitle")}
              actionLabel={t("clientAppointments.exploreArtists")}
              onAction={() => router.push("/(public)/explore")}
            />
          )
        }
        renderItem={renderAppointment}
      />
    </SafeAreaView>
  );
}
