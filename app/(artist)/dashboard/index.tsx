/**
 * ARTIST DASHBOARD
 *
 * The home screen for artists. Shows:
 * - Personalized greeting with level progress
 * - Pending appointment requests (needs attention!)
 * - The next seven days as a page of a studio booking book: sessions inked
 *   in, open slots pencilled, today in red
 * - Requests waiting, sessions further ahead, quick actions
 */

import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar } from "@components/ui";
import Feather from "@expo/vector-icons/Feather";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useAppointmentRequests, useArtistSlots } from "@hooks/useSlots";
import { AppointmentStatus, SlotStatus } from "@/types/models";
import { buildWeek, laterSessions, AgendaSession, AgendaFree } from "@utils/agenda";
import { isoWeek } from "@utils/flash";
import { fonts } from "@theme";

const PAPER = "#EDE6DA";
const INK = "#121110";
const MUTED = "#5E574E";
const RED_ON_PAPER = "#B83A27";
/** Width of the red-ruled margin that holds the day. */
const MARGIN = 58;
import { LEVEL_TITLES } from "@utils/constants";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { dateLocale } from "@utils/dateLocale";

export default function ArtistDashboard() {
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const { data: allRequests, isLoading, refetch, isRefetching } = useAppointmentRequests(artist?.id);

  const pending = allRequests?.filter(
    (r) => r.status === AppointmentStatus.REQUESTED
  ) ?? [];
  // A paid deposit is still a confirmed booking: it must stay on the dashboard.
  const upcoming = allRequests?.filter(
    (r) => r.status === AppointmentStatus.CONFIRMED || r.status === AppointmentStatus.DEPOSIT_PAID
  ) ?? [];

  const level = artist?.gamification.level ?? 1;
  const levelTitle = LEVEL_TITLES[level]
    ? t(`artistHome.levelTitles.${level}`)
    : t("artistHome.levelFallback");
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t("artistHome.greetingMorning")
      : hour < 18
        ? t("artistHome.greetingAfternoon")
        : t("artistHome.greetingEvening");

  // ── Booking book: sessions with a date, and open slots, for the next 7 days ──
  const { data: slots } = useArtistSlots(artist?.id);
  const now = new Date();
  const slotById = new Map((slots ?? []).map((sl) => [sl.id, sl]));
  const sessions: AgendaSession[] = upcoming.flatMap((r) => {
    const sl = r.slotId ? slotById.get(r.slotId) : undefined;
    return sl ? [{ id: r.id, start: sl.startTime, end: sl.endTime, client: r.clientName, title: r.tattooDescription, paid: !!r.depositPaid }] : [];
  });
  const free: AgendaFree[] = (slots ?? [])
    .filter((sl) => sl.status === SlotStatus.AVAILABLE && sl.startTime > now)
    .map((sl) => ({ id: sl.id, start: sl.startTime, end: sl.endTime }));
  const week = buildWeek(now, sessions, free);
  const later = laterSessions(now, sessions).slice(0, 3);
  const weekSessions = week.reduce((n, d) => n + d.sessions.length, 0);
  const weekFree = week.reduce((n, d) => n + d.free.length, 0);
  const loc = dateLocale();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F07A66" />
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, paddingBottom: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("a11y.openSettings")} onPress={() => router.push("/(artist)/settings")}>
              <Avatar uri={artist?.avatarUrl} name={artist?.displayName ?? "A"} size="md" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#A39C90", fontSize: 13 }}>{greeting} · {levelTitle}</Text>
              <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }} numberOfLines={1}>
                {artist?.displayName}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/(artist)/badges")}
            accessibilityRole="button"
            accessibilityLabel={t("artistNav.menu.badges")}
            style={{ backgroundColor: "#1C1A18", borderRadius: 12, padding: 10, borderWidth: 1, borderColor: "#34302B" }}
          >
            <Feather name="award" size={20} color="#F2CF7A" />
          </TouchableOpacity>
        </View>

        {/* Requests waiting */}
        {pending.length > 0 && (
          <TouchableOpacity
            onPress={() => router.push("/(artist)/appointments")}
            accessibilityRole="button"
            style={{ marginHorizontal: 16, marginTop: 8, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.5, borderColor: "#E8553F", borderRadius: 10, padding: 14 }}
          >
            <Feather name="bell" size={18} color="#F07A66" />
            <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700", flex: 1 }}>
              {t("agenda.requests", { count: pending.length })}
            </Text>
            <Feather name="chevron-right" size={18} color="#F07A66" />
          </TouchableOpacity>
        )}

        {/* The booking book page */}
        <View style={{ marginHorizontal: 16, marginTop: 16, backgroundColor: PAPER, borderRadius: 4, overflow: "hidden" }}>
          <View style={{ position: "absolute", top: 0, bottom: 0, left: MARGIN, width: 1.5, backgroundColor: "#D9826F" }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingLeft: MARGIN + 12, paddingRight: 14, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 2, borderColor: INK }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, color: INK, textTransform: "uppercase" }}>
              {t("agenda.week", { week: isoWeek(now).week })}
            </Text>
            <Text style={{ fontSize: 13, color: MUTED }}>
              {format(week[0].date, "d MMM", { locale: loc })} – {format(week[6].date, "d MMM", { locale: loc })}
            </Text>
          </View>
          {week.map((day) => (
            <View key={day.date.toISOString()} style={{ flexDirection: "row", minHeight: 58, borderBottomWidth: 1, borderColor: "#C9BFAF" }}>
              <View style={{ width: MARGIN, alignItems: "center", justifyContent: "center", paddingVertical: 6 }}>
                <Text style={{ fontFamily: fonts.displayBold, fontSize: 13, color: day.isToday ? RED_ON_PAPER : MUTED, textTransform: "uppercase" }}>
                  {format(day.date, "EEE", { locale: loc }).replace(/\./g, "")}
                </Text>
                <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: day.isToday ? RED_ON_PAPER : INK }}>
                  {format(day.date, "d")}
                </Text>
              </View>
              <View style={{ flex: 1, paddingLeft: 12, paddingRight: 10, paddingVertical: 8, gap: 6, justifyContent: "center" }}>
                {day.sessions.map((sess) => (
                  <TouchableOpacity key={sess.id} onPress={() => router.push(`/(artist)/appointments/${sess.id}` as any)} accessibilityRole="button" style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: INK, width: 44 }}>{format(sess.start, "HH:mm")}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: "700", color: INK }} numberOfLines={1}>{sess.client}</Text>
                      <Text style={{ fontSize: 12, color: MUTED }} numberOfLines={1}>
                        {sess.title}{sess.paid ? ` · ${t("agenda.paid")}` : ""}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {day.free.length > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {day.free.map((f) => (
                      <View key={f.id} accessibilityLabel={t("agenda.freeA11y", { time: format(f.start, "HH:mm") })} style={{ borderWidth: 1, borderStyle: "dashed", borderColor: "#9A9083", borderRadius: 3, paddingHorizontal: 7, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 12, color: MUTED }}>{t("agenda.free")} {format(f.start, "HH:mm")}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          ))}
        </View>
        <Text style={{ color: "#A39C90", fontSize: 13, marginHorizontal: 16, marginTop: 10 }}>
          {weekSessions === 0 && weekFree === 0
            ? t("agenda.emptyWeek")
            : `${t("agenda.sessions", { count: weekSessions })} · ${t("agenda.freeSlots", { count: weekFree })}`}
        </Text>

        {/* Further ahead */}
        {later.length > 0 && (
          <View style={{ marginHorizontal: 16, marginTop: 22 }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 22, color: "#EDE6DA", textTransform: "uppercase", marginBottom: 6 }}>{t("agenda.later")}</Text>
            {later.map((sess) => (
              <TouchableOpacity accessibilityRole="button" key={sess.id} onPress={() => router.push(`/(artist)/appointments/${sess.id}` as any)} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderColor: "#26231F" }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 20, color: "#F07A66", width: 70, textTransform: "uppercase" }}>{format(sess.start, "d MMM", { locale: loc }).replace(/\./g, "")}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "700" }} numberOfLines={1}>{sess.client}</Text>
                  <Text style={{ color: "#A39C90", fontSize: 12 }} numberOfLines={1}>{format(sess.start, "HH:mm")} · {sess.title}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Quick actions */}
        <View style={{ flexDirection: "row", gap: 10, marginHorizontal: 16, marginTop: 22 }}>
          {[
            { icon: "plus-square" as const, label: t("artistHome.newSlot"), to: "/(artist)/slots/new", primary: true },
            { icon: "navigation" as const, label: t("artistHome.myTrips"), to: "/(artist)/trips", primary: false },
            { icon: "image" as const, label: t("artistHome.portfolio"), to: "/(artist)/portfolio", primary: false },
          ].map((a) => (
            <TouchableOpacity
              key={a.to}
              onPress={() => router.push(a.to as any)}
              accessibilityRole="button"
              style={{ flex: 1, borderRadius: 10, paddingVertical: 14, alignItems: "center", gap: 6, backgroundColor: a.primary ? "#E8553F" : "#1C1A18", borderWidth: a.primary ? 0 : 1, borderColor: "#34302B" }}
            >
              <Feather name={a.icon} size={20} color={a.primary ? INK : "#EDE6DA"} />
              <Text style={{ color: a.primary ? INK : "#EDE6DA", fontSize: 13, fontWeight: "700" }}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
