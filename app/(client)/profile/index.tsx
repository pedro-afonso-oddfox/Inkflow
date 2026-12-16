/**
 * CLIENT PROFILE SCREEN
 *
 * 📚 LESSON: This reuses exactly the same avatar upload pattern as the
 * artist settings screen — tap avatar → pickMedia → uploadToStorage →
 * updateClientProfile → setUser in Zustand.
 *
 * The preferred styles section lets the client toggle which tattoo styles
 * they're interested in. This is used to personalise the explore feed in
 * a future iteration.
 */

import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Card } from "@components/ui";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { signOut } from "@services/firebase/auth";
import { DeleteAccountModal } from "@components/ui/DeleteAccountModal";
import { updateClientProfile } from "@services/firebase/firestore";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { TattooStyle } from "@/types/models";
import { STORAGE_PATHS } from "@utils/constants";
import { useTranslation } from "react-i18next";
import { openLegal } from "@utils/legal";
import { MadeByOddfox } from "@components/MadeByOddfox";
import Feather from "@expo/vector-icons/Feather";
import { format } from "date-fns";
import { useQuery, useQueries } from "@tanstack/react-query";
import { getClientAppointments, getArtistProfile } from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { dateLocale } from "@utils/dateLocale";
import { fonts } from "@theme";
import { doneTattoos, plannedTattoos, byZone, stampsFor, stampTilt, passportNumber } from "@utils/passport";
import type { BodyZone } from "@utils/bodyZones";
import { Stamp } from "@components/ui/Stamp";
import { PassportDataPage } from "@components/passport/PassportDataPage";
import { BodyRecord } from "@components/passport/BodyRecord";

const STAMP_COLORS = ["#E8553F", "#7FA7C9", "#F2CF7A", "#8FC79A"];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Text style={{ fontFamily: fonts.display, fontSize: 26, color: "#EDE6DA", textTransform: "uppercase", marginTop: 28, marginBottom: 12 }}>
      {children}
    </Text>
  );
}

const ALL_STYLES = Object.values(TattooStyle);

export default function ClientProfileScreen() {
  const { t } = useTranslation();
  const client = useAuthStore(selectClientProfile);
  const { clearUser, setUser, user } = useAuthStore();
  const { pickMedia, uploadToStorage } = useMediaUpload();

  const [avatarUploading, setAvatarUploading] = useState(false);
  const [savingStyles, setSavingStyles] = useState(false);
  const [selectedStyles, setSelectedStyles] = useState<TattooStyle[]>(
    client?.preferredStyles ?? []
  );
  const [stylesChanged, setStylesChanged] = useState(false);

  const handleAvatarUpload = async () => {
    if (!client) return;
    const asset = await pickMedia("images", true);
    if (!asset) return;

    setAvatarUploading(true);
    try {
      const url = await uploadToStorage(
        asset.uri,
        STORAGE_PATHS.avatar(client.id),
        "image/jpeg"
      );
      await updateClientProfile(client.id, { avatarUrl: url });
      if (user) setUser({ ...user, avatarUrl: url } as typeof user);
    } catch {
      Alert.alert(t("clientProfile.uploadFailedTitle"), t("clientProfile.uploadFailedBody"));
    } finally {
      setAvatarUploading(false);
    }
  };

  const toggleStyle = (style: TattooStyle) => {
    setSelectedStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
    setStylesChanged(true);
  };

  const saveStyles = async () => {
    if (!client) return;
    setSavingStyles(true);
    try {
      await updateClientProfile(client.id, { preferredStyles: selectedStyles });
      if (user) setUser({ ...user, preferredStyles: selectedStyles } as typeof user);
      setStylesChanged(false);
    } catch {
      Alert.alert(t("clientProfile.errorTitle"), t("clientProfile.saveStylesError"));
    } finally {
      setSavingStyles(false);
    }
  };

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  // ── Passport data: tattoos, where they are, who did them ──
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 600) - 32;
  const { data: appointments } = useQuery({
    queryKey: queryKeys.myAppointments(client?.id ?? ""),
    queryFn: () => getClientAppointments(client!.id),
    enabled: !!client?.id,
  });
  const done = useMemo(() => doneTattoos(appointments ?? []), [appointments]);
  const planned = useMemo(() => plannedTattoos(appointments ?? []), [appointments]);
  const doneByZone = useMemo(() => byZone(done), [done]);
  const plannedByZone = useMemo(() => byZone(planned), [planned]);
  const doneCounts = useMemo(() => new Map([...doneByZone].map(([z, list]) => [z, list.length])), [doneByZone]);
  const plannedZones = useMemo(() => new Set(plannedByZone.keys()), [plannedByZone]);
  const stamps = useMemo(() => stampsFor(done), [done]);
  const firstDate = stamps[0]?.firstAt;
  const artistIds = useMemo(() => [...new Set([...done, ...planned].map((a) => a.artistId))], [done, planned]);
  const artistQueries = useQueries({
    queries: artistIds.map((id) => ({ queryKey: queryKeys.artist(id), queryFn: () => getArtistProfile(id) })),
  });
  const artistById = new Map(artistQueries.flatMap((q) => (q.data ? [[q.data.id, q.data] as const] : [])));

  const openZone = (zone: BodyZone) => {
    const latest = doneByZone.get(zone)?.[0];
    if (latest) return router.push(`/(client)/healing/${latest.id}` as any);
    const next = plannedByZone.get(zone)?.[0];
    if (next) router.push(`/(client)/appointments/${next.id}` as any);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      t("clientProfile.deleteAccount"),
      t("clientProfile.deleteAccountBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("clientProfile.continue"), style: "destructive", onPress: () => setDeleteModalVisible(true) },
      ]
    );
  };

  const handleAccountDeleted = () => {
    setDeleteModalVisible(false);
    clearUser();
    router.replace("/(public)/explore");
  };

  const handleSignOut = async () => {
    Alert.alert(t("clientProfile.signOut"), t("clientProfile.signOutConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("clientProfile.signOut"),
        style: "destructive",
        onPress: async () => {
          await signOut();
          clearUser();
          router.replace("/(auth)/welcome");
        },
      },
    ]);
  };

  if (!client) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["top"]}>
      <ScrollView testID="profile-scroll-view" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <PassportDataPage
          name={client.displayName}
          email={client.email}
          number={passportNumber(client.id)}
          avatarUrl={client.avatarUrl}
          uploading={avatarUploading}
          onPhoto={handleAvatarUpload}
          summary={
            done.length
              ? `${t("passport.tattoos", { count: done.length })} · ${t("passport.since", { date: format(firstDate!, "MMM yyyy", { locale: dateLocale() }) })}`
              : t("passport.tattoos", { count: 0 })
          }
        />

        {/* Your body */}
        <SectionTitle>{t("passport.body")}</SectionTitle>
        <BodyRecord width={contentWidth} done={doneCounts} planned={plannedZones} onZone={openZone} />
        <Text style={{ color: "#8A8378", fontSize: 13, marginTop: 8 }}>
          {done.length || planned.length ? t("passport.bodyHint") : t("passport.bodyEmpty")}
        </Text>

        {/* Stamps */}
        <SectionTitle>{t("passport.stamps")}</SectionTitle>
        {stamps.length === 0 ? (
          <Text style={{ color: "#8A8378", fontSize: 13, lineHeight: 19 }}>{t("passport.stampsEmpty")}</Text>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14, paddingVertical: 4 }}>
            {stamps.map((st, i) => {
              const a = artistById.get(st.artistId);
              return (
                <TouchableOpacity
                  key={st.artistId}
                  onPress={() => router.push(`/(client)/artists/${st.artistId}` as any)}
                  accessibilityRole="button"
                  accessibilityLabel={a?.displayName ?? ""}
                >
                  <Stamp
                    title={a?.displayName ?? "…"}
                    top={a?.baseCity ?? ""}
                    bottom={`${format(st.firstAt, "MMM yyyy", { locale: dateLocale() })} · ${st.count}×`}
                    tilt={stampTilt(st.artistId)}
                    color={STAMP_COLORS[i % STAMP_COLORS.length]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Tattoo list */}
        {done.length > 0 && (
          <>
            <SectionTitle>{t("passport.list")}</SectionTitle>
            <View style={{ borderTopWidth: 1, borderColor: "#26231F", marginBottom: 8 }}>
              {done.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  onPress={() => router.push(`/(client)/healing/${a.id}` as any)}
                  accessibilityRole="button"
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: "#26231F" }}
                >
                  <Text style={{ fontFamily: fonts.display, fontSize: 22, color: "#E8553F", width: 54 }}>
                    {format(a.completedAt ?? a.createdAt, "MM.yy")}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "600" }} numberOfLines={1}>{a.tattooDescription}</Text>
                    <Text style={{ color: "#A39C90", fontSize: 13 }} numberOfLines={1}>
                      {a.bodyPlacement}{artistById.get(a.artistId) ? ` · ${artistById.get(a.artistId)!.displayName}` : ""}
                    </Text>
                  </View>
                  <Feather name="book-open" size={16} color="#F07A66" accessibilityLabel={t("passport.healing")} />
                  <Feather name="chevron-right" size={16} color="#8A8378" />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <SectionTitle>{t("passport.settings")}</SectionTitle>

        {/* Loyalty points */}
        {client.gamification.loyaltyPoints > 0 && (
          <TouchableOpacity accessibilityRole="button"
            onPress={() => router.push("/(client)/loyalty")}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 }}
          >
            <Feather name="award" size={18} color="#F2CF7A" />
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}>
              <Text style={{ fontWeight: "800", color: "#F2CF7A" }}>{client.gamification.loyaltyPoints}</Text> {t("clientProfile.loyaltyPoints")}
            </Text>
          </TouchableOpacity>
        )}

        {/* Preferred Styles */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 }}>
            {t("clientProfile.preferredStyles")}
          </Text>
          {stylesChanged && (
            <TouchableOpacity accessibilityRole="button" onPress={saveStyles} disabled={savingStyles}>
              {savingStyles
                ? <ActivityIndicator size="small" color="#E8553F" />
                : <Text style={{ color: "#F07A66", fontSize: 13, fontWeight: "700" }}>{t("common.save")}</Text>
              }
            </TouchableOpacity>
          )}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
          {ALL_STYLES.map((style) => {
            const selected = selectedStyles.includes(style);
            return (
              <TouchableOpacity accessibilityRole="button"
                key={style}
                onPress={() => toggleStyle(style)}
                style={{
                  paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: selected ? "#E8553F" : "#34302B",
                  backgroundColor: selected ? "#3A1D17" : "transparent",
                }}
              >
                <Text style={{ color: selected ? "#F2A595" : "#A39C90", fontSize: 13, fontWeight: "600" }}>
                  {t(`styleNames.${style}`)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Settings rows */}
        <Card style={{ marginBottom: 20 }}>
          <TouchableOpacity accessibilityRole="button"
            testID="edit-profile-row"
            style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#26231F", flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => router.push("/(client)/profile/edit" as any)}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}><Feather name="edit-2" size={15} color="#A39C90" />{"   "}{t("clientProfile.editNamePhone")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button"
            testID="notifications-row"
            style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#26231F", flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => router.push("/(client)/profile/notifications" as any)}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}><Feather name="bell" size={15} color="#A39C90" />{"   "}{t("clientProfile.notifications")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button"
            testID="loyalty-row"
            style={{ paddingVertical: 14, flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => router.push("/(client)/loyalty")}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}><Feather name="award" size={15} color="#A39C90" />{"   "}{t("clientProfile.loyaltyRewards")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
        </Card>

        {/* Legal */}
        <Card style={{ marginBottom: 20 }}>
          <TouchableOpacity accessibilityRole="button"
            testID="privacy-row"
            style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#26231F", flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => openLegal("privacy")}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}><Feather name="lock" size={15} color="#A39C90" />{"   "}{t("clientProfile.privacyPolicy")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button"
            testID="terms-row"
            style={{ paddingVertical: 14, flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => openLegal("terms")}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}><Feather name="file-text" size={15} color="#A39C90" />{"   "}{t("clientProfile.termsOfService")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
        </Card>

        <MadeByOddfox />

        {/* Sign out */}
        <TouchableOpacity accessibilityRole="button"
          onPress={handleSignOut}
          style={{ backgroundColor: "#450a0a", borderRadius: 14, padding: 16, alignItems: "center", marginBottom: 12 }}
        >
          <Text style={{ color: "#ef4444", fontSize: 15, fontWeight: "700" }}>{t("clientProfile.signOut")}</Text>
        </TouchableOpacity>

        {/* Delete account */}
        <TouchableOpacity accessibilityRole="button"
          onPress={handleDeleteAccount}
          style={{ padding: 16, alignItems: "center" }}
        >
          <Text style={{ color: "#8A8378", fontSize: 13 }}>{t("clientProfile.deleteAccount")}</Text>
        </TouchableOpacity>
      </ScrollView>
      <DeleteAccountModal
        visible={deleteModalVisible}
        onClose={() => setDeleteModalVisible(false)}
        onDeleted={handleAccountDeleted}
      />
    </SafeAreaView>
  );
}
