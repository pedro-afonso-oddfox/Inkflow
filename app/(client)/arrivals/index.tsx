/**
 * ARRIVALS BOARD — client (concept C)
 *
 * Guest spots shown like an airport arrivals board: who is landing in the
 * city, when, in what style, and how many slots are left. "Departures"
 * flips it round: where the artists you've booked with are travelling.
 */

import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Platform, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTranslation, Trans } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Feather from "@expo/vector-icons/Feather";
import { TattooStyle } from "@/types/models";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { getClientAppointments } from "@services/firebase/firestore";
import {
  getUpcomingTrips, boardCities, getArrivalRows, getMyArrivalAlerts, setArrivalAlert, ArrivalRow,
} from "@services/firebase/arrivals";
import { slotBadge, boardDate, boardName } from "@utils/arrivals";
import { cityKey as toCityKey } from "@utils/flash";
import { fonts } from "@theme";

const BG = "#0B0A09";
const PANEL = "#161412";
const LINE = "#26231F";
const BONE = "#EDE6DA";
const MUTED = "#8A8378";
const TAPE = "#F2CF7A";
const RED = "#E8553F";
const GREEN = "#8FE0B8";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

const BADGE_COLOR = { last: RED, free: GREEN, full: BONE, soon: "#A39C90" } as const;

function Board({ rows, mode, lang }: { rows: ArrivalRow[]; mode: "arrivals" | "departures"; lang: string }) {
  const { t } = useTranslation();
  const cell = { fontFamily: MONO, fontSize: 12, color: BONE } as const;
  return (
    <View style={{ marginHorizontal: 16, marginTop: 20, backgroundColor: PANEL, borderRadius: 12, borderWidth: 1, borderColor: LINE }}>
      <View style={{ flexDirection: "row", gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: LINE }}>
        <Text style={[cell, { width: 52, color: MUTED, letterSpacing: 1 }]}>{t("arrivals.colDate")}</Text>
        <Text style={[cell, { flex: 1, color: MUTED, letterSpacing: 1 }]}>{t("arrivals.colArtist")}</Text>
        <Text style={[cell, { width: 76, color: MUTED, letterSpacing: 1 }]}>{t("arrivals.colStyle")}</Text>
        <Text style={[cell, { width: 66, color: MUTED, letterSpacing: 1 }]}>{t("arrivals.colSlots")}</Text>
      </View>
      {rows.map((r, i) => {
        const badge = slotBadge(r.free, r.total);
        const style = r.artist.styles?.[0];
        return (
          <TouchableOpacity
            key={r.trip.id}
            onPress={() => router.push(`/(client)/artists/${r.artist.id}` as any)}
            accessibilityRole="button"
            accessibilityLabel={`${boardDate(r.trip.startDate, lang)}, ${r.artist.displayName}, ${t(`arrivals.badge.${badge}`, { count: r.free })}`}
            style={{
              flexDirection: "row", gap: 8, padding: 12, alignItems: "center",
              borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderBottomColor: LINE,
              opacity: badge === "full" ? 0.5 : 1,
            }}
          >
            <Text style={[cell, { width: 52, color: TAPE, fontWeight: "700" }]}>{boardDate(r.trip.startDate, lang)}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[cell, { fontWeight: "700" }]} numberOfLines={1}>{boardName(r.artist.displayName)}</Text>
              <Text style={[cell, { color: MUTED }]} numberOfLines={1}>
                {mode === "arrivals"
                  ? r.artist.baseCity.toUpperCase()
                  : `→ ${r.trip.destinationCity.toUpperCase()}`}
              </Text>
            </View>
            <Text style={[cell, { width: 76 }]} numberOfLines={1}>
              {style ? t(`styleNames.${style}`).toUpperCase() : "—"}
            </Text>
            <Text style={[cell, { width: 66, fontWeight: "700", color: BADGE_COLOR[badge] }]} numberOfLines={1}>
              {t(`arrivals.badge.${badge}`, { count: r.free })}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function ArrivalsScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split("-")[0] ?? "en";
  const client = useAuthStore(selectClientProfile);
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"arrivals" | "departures">("arrivals");
  const [cityKey, setCityKey] = useState<string | null>(null);

  const { data: trips, isLoading } = useQuery({ queryKey: ["upcomingTrips"], queryFn: () => getUpcomingTrips() });
  const cities = useMemo(() => boardCities(trips ?? []), [trips]);
  const city = cities.find((c) => c.key === cityKey) ?? cities[0];

  // Artists this client knows: CRM links + anyone they've booked with
  const { data: myArtistIds } = useQuery({
    queryKey: ["myArtistIds", client?.id],
    enabled: !!client?.id,
    queryFn: async () => {
      const appts = await getClientAppointments(client!.id).catch(() => []);
      return new Set([...(client!.connectedArtistIds ?? []), ...appts.map((a) => a.artistId)]);
    },
  });

  const shownTrips = useMemo(() => {
    if (!trips) return [];
    if (mode === "departures") return trips.filter((tr) => myArtistIds?.has(tr.artistId));
    return city ? trips.filter((tr) => toCityKey(tr.destinationCity) === city.key) : [];
  }, [trips, mode, city?.key, myArtistIds]);

  const { data: rows, isLoading: rowsLoading } = useQuery({
    queryKey: ["arrivalRows", mode, mode === "arrivals" ? city?.key : "mine", shownTrips.map((x) => x.id).join(",")],
    queryFn: () => getArrivalRows(shownTrips),
    enabled: !!trips,
  });

  // Alert: style defaults to the client's first preferred style
  const [alertStyle, setAlertStyle] = useState<TattooStyle>(client?.preferredStyles?.[0] ?? TattooStyle.BLACKWORK);
  const [stylePicker, setStylePicker] = useState(false);
  const { data: alerts } = useQuery({
    queryKey: ["arrivalAlerts", client?.id],
    queryFn: () => getMyArrivalAlerts(client!.id),
    enabled: !!client?.id,
  });
  const alertOn = !!city && !!alerts?.some((a) => a.cityKey === city.key && a.style === alertStyle);

  async function toggleAlert() {
    if (!client || !city) return;
    try {
      await setArrivalAlert(client.id, city, alertStyle, !alertOn);
      queryClient.invalidateQueries({ queryKey: ["arrivalAlerts", client.id] });
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "");
    }
  }

  const loading = isLoading || rowsLoading;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 6 }}>
          <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" style={{ marginBottom: 8 }}>
            <Text style={{ color: "#F07A66", fontSize: 15 }}>← {t("common.back")}</Text>
          </TouchableOpacity>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Feather name="navigation" size={26} color={TAPE} />
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 40, color: BONE, textTransform: "uppercase" }}>
              {mode === "arrivals" ? t("arrivals.title") : t("arrivals.departuresTitle")}
            </Text>
          </View>
          <Text style={{ fontSize: 14, color: "#A39C90" }}>
            {mode === "arrivals" && city ? t("arrivals.subtitle", { city: city.name }) : t("arrivals.subtitleAll")}
          </Text>
        </View>

        {mode === "arrivals" && cities.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingTop: 14 }}>
            {cities.map((c) => {
              const active = c.key === city?.key;
              return (
                <TouchableOpacity
                  key={c.key}
                  onPress={() => setCityKey(c.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={{ paddingHorizontal: 12, height: 30, justifyContent: "center", borderRadius: 15, borderWidth: 1, borderColor: active ? TAPE : "#34302B" }}
                >
                  <Text style={{ fontFamily: MONO, fontSize: 12, color: active ? TAPE : BONE }}>
                    {c.name.toUpperCase()} · {c.count}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {loading ? (
          <ActivityIndicator color={TAPE} style={{ marginTop: 50 }} />
        ) : rows && rows.length > 0 ? (
          <Board rows={rows} mode={mode} lang={lang} />
        ) : (
          <Text style={{ marginHorizontal: 20, marginTop: 30, fontSize: 14, lineHeight: 21, color: "#A39C90" }}>
            {mode === "departures"
              ? t("arrivals.emptyDepartures")
              : city ? t("arrivals.empty", { city: city.name }) : t("arrivals.emptyAll")}
          </Text>
        )}

        {/* Alert */}
        {mode === "arrivals" && city && (
          <View style={{ marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: 12, backgroundColor: "#1C1A18", gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Feather name="bell" size={20} color={BONE} />
              <TouchableOpacity accessibilityRole="button" style={{ flex: 1 }} onPress={() => setStylePicker((v) => !v)} accessibilityHint={t("arrivals.pickStyle")}>
                <Text style={{ fontSize: 13, lineHeight: 19, color: BONE }}>
                  <Trans
                    i18nKey="arrivals.alertText"
                    values={{ style: t(`styleNames.${alertStyle}`).toLowerCase(), city: city.name }}
                    components={{ b: <Text style={{ fontWeight: "700", textDecorationLine: "underline" }} /> }}
                  />
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleAlert}
                accessibilityRole="switch"
                accessibilityState={{ checked: alertOn }}
                style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: "center", backgroundColor: alertOn ? "transparent" : BONE, borderWidth: alertOn ? 1 : 0, borderColor: GREEN }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: alertOn ? GREEN : "#121110" }}>
                  {alertOn ? t("arrivals.alertOff") : t("arrivals.alertOn")}
                </Text>
              </TouchableOpacity>
            </View>
            {stylePicker && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {Object.values(TattooStyle).map((s) => (
                  <TouchableOpacity accessibilityRole="button"
                    key={s}
                    onPress={() => { setAlertStyle(s); setStylePicker(false); }}
                    style={{ paddingHorizontal: 10, height: 28, justifyContent: "center", borderRadius: 14, borderWidth: 1, borderColor: s === alertStyle ? TAPE : "#34302B" }}
                  >
                    <Text style={{ fontSize: 12, color: s === alertStyle ? TAPE : BONE }}>{t(`styleNames.${s}`)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Arrivals / Departures switch */}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, flexDirection: "row", gap: 8, borderTopWidth: 1, borderTopColor: LINE, backgroundColor: BG }}>
        {(["arrivals", "departures"] as const).map((m) => (
          <TouchableOpacity
            key={m}
            onPress={() => setMode(m)}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
            style={{ flex: 1, minHeight: 44, borderRadius: 22, borderWidth: mode === m ? 1 : 0, borderColor: "#34302B", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 }}
          >
            <Text style={{ fontSize: 13, fontWeight: mode === m ? "600" : "500", color: mode === m ? BONE : MUTED, textAlign: "center" }}>
              {t(m === "arrivals" ? "arrivals.arrivalsTab" : "arrivals.departuresTab")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}
