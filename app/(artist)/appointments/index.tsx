/**
 * ARTIST APPOINTMENTS SCREEN
 *
 * Full list of all appointment requests across all statuses.
 * Tapping a row opens the detail screen.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, Badge, Button, EmptyState } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useAppointmentRequests } from "@hooks/useSlots";
import { AppointmentStatus } from "@/types/models";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";

type FilterKey = "all" | "requested" | "confirmed" | "completed" | "cancelled";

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

const FILTERS: { key: FilterKey; labelKey: string }[] = [
  { key: "all",       labelKey: "artistAppointments.filters.all"       },
  { key: "requested", labelKey: "artistAppointments.filters.pending"   },
  { key: "confirmed", labelKey: "artistAppointments.filters.confirmed" },
  { key: "completed", labelKey: "artistAppointments.filters.done"      },
  { key: "cancelled", labelKey: "artistAppointments.filters.cancelled" },
];

const CANCELLED_STATUSES = [
  AppointmentStatus.CANCELLED_BY_ARTIST,
  AppointmentStatus.CANCELLED_BY_CLIENT,
  AppointmentStatus.NO_SHOW,
];

export default function AppointmentsScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const [filter, setFilter] = useState<FilterKey>("all");
  const { data: requests, isRefetching, refetch } = useAppointmentRequests(artist?.id);

  const filtered = (requests ?? []).filter((r) => {
    if (filter === "all")       return true;
    if (filter === "requested") return r.status === AppointmentStatus.REQUESTED;
    if (filter === "confirmed") return (
      r.status === AppointmentStatus.CONFIRMED ||
      r.status === AppointmentStatus.DEPOSIT_PAID
    );
    if (filter === "completed") return r.status === AppointmentStatus.COMPLETED;
    if (filter === "cancelled") return CANCELLED_STATUSES.includes(r.status);
    return true;
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, paddingBottom: 8 }}>
        <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800" }}>
          {t("artistAppointments.title")}
        </Text>
        <Button variant="secondary" size="sm" onPress={() => router.push("/(artist)/slots/index" as any)}>
          {t("artistAppointments.manageSlots")}
        </Button>
      </View>

      {/* Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 12, alignItems: "center" }}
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
            <Text
              style={{
                color: filter === f.key ? "#F2A595" : "#A39C90",
                fontSize: 13,
                fontWeight: "600",
              }}
            >
              {t(f.labelKey)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* List */}
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F07A66" />
        }
        contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 10 }}
      >
        {filtered.length === 0 ? (
          <EmptyState
            emoji="📋"
            title={t("artistAppointments.emptyTitle")}
            subtitle={t("artistAppointments.emptySubtitle")}
          />
        ) : (
          filtered.map((req) => {
            const meta = STATUS_META[req.status];
            return (
              <TouchableOpacity accessibilityRole="button"
                key={req.id}
                testID="appointment-row"
                onPress={() =>
                  router.push(`/(artist)/appointments/${req.id}`)
                }
                style={{
                  backgroundColor: "#1C1A18",
                  borderRadius: 14,
                  padding: 14,
                  borderWidth: 1,
                  borderColor: "#34302B",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <Avatar
                    uri={req.clientAvatarUrl}
                    name={req.clientName}
                    size="md"
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: "#EDE6DA",
                        fontSize: 15,
                        fontWeight: "700",
                      }}
                    >
                      {req.clientName}
                    </Text>
                    <Text
                      style={{ color: "#A39C90", fontSize: 12 }}
                      numberOfLines={1}
                    >
                      {req.tattooDescription}
                    </Text>
                    <Text style={{ color: "#8A8378", fontSize: 11, marginTop: 2 }}>
                      {format(req.createdAt, "d MMM yyyy", { locale: dateLocale() })}
                    </Text>
                  </View>
                  <Badge label={t(meta.labelKey)} variant={meta.variant} size="sm" />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
