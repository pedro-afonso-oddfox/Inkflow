/**
 * CLIENT · HEALING DIARY
 *
 * Opens the diary for one completed appointment, creating it on first visit.
 */

import React from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { getClientAppointments, getArtistProfile } from "@services/firebase/firestore";
import { ensureHealingJournal } from "@services/firebase/healing";
import { queryKeys } from "@config/queryClient";
import { AppointmentStatus } from "@/types/models";
import { HealingDiary } from "@components/healing/HealingDiary";
import { colors } from "@theme";

export default function ClientHealingScreen() {
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  const client = useAuthStore(selectClientProfile);
  const { t } = useTranslation();

  const { data: appointments } = useQuery({
    queryKey: queryKeys.myAppointments(client?.id ?? ""),
    queryFn: () => getClientAppointments(client!.id),
    enabled: !!client?.id,
  });
  const appt = appointments?.find((a) => a.id === appointmentId);

  const { data: journal, isError } = useQuery({
    queryKey: ["healingJournal", appointmentId],
    queryFn: async () => {
      const artist = await getArtistProfile(appt!.artistId);
      return ensureHealingJournal(appt!, artist?.displayName ?? "");
    },
    enabled: !!appt && appt.status === AppointmentStatus.COMPLETED,
  });

  if (isError || (appt && appt.status !== AppointmentStatus.COMPLETED)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgBase, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: colors.textSecondary, textAlign: "center" }}>{t("common.error")}</Text>
      </View>
    );
  }

  if (!journal) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgBase, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return <HealingDiary appointmentId={appointmentId} role="client" initialJournal={journal} />;
}
