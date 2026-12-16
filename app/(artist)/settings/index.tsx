/**
 * ARTIST SETTINGS SCREEN — with real photo uploads
 *
 * 📚 LESSON: Profile photos follow a simple pattern:
 * 1. User taps the avatar/cover
 * 2. pickMedia opens the OS picker
 * 3. uploadToStorage sends the file to Firebase Storage
 * 4. updateArtistProfile saves the new URL to Firestore
 * 5. setUser refreshes Zustand so the UI updates instantly
 *
 * We show a small loading overlay on the image while uploading
 * so the user knows something is happening.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, Card, Badge } from "@components/ui";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { signOut } from "@services/firebase/auth";
import { DeleteAccountModal } from "@components/ui/DeleteAccountModal";
import { updateArtistProfile } from "@services/firebase/firestore";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { useGoogleCalendar } from "@hooks/useGoogleCalendar";
import { STORAGE_PATHS } from "@utils/constants";
import { openLegal } from "@utils/legal";
import { MadeByOddfox } from "@components/MadeByOddfox";
import { formatMoney } from "@utils/money";
import { useTranslation } from "react-i18next";

function SettingRow({
  emoji,
  label,
  subtitle,
  onPress,
  rightElement,
}: {
  emoji: string;
  label: string;
  subtitle?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
}) {
  return (
    <TouchableOpacity accessibilityRole="button"
      onPress={onPress}
      disabled={!onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#26231F" }}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <Text style={{ fontSize: 22 }}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: "#EDE6DA", fontSize: 15 }}>{label}</Text>
        {subtitle && <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {rightElement || (onPress && <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>)}
    </TouchableOpacity>
  );
}

export default function ArtistSettingsScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const { clearUser, setUser, user } = useAuthStore();
  const { pickMedia, uploadToStorage } = useMediaUpload();
  const { isConnected: calendarConnected, connectGoogleCalendar, disconnectGoogleCalendar } = useGoogleCalendar();

  const [avatarUploading, setAvatarUploading] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [bookingToggling, setBookingToggling] = useState(false);

  const handleAvatarUpload = async () => {
    if (!artist) return;
    const asset = await pickMedia("images", true);
    if (!asset) return;

    setAvatarUploading(true);
    try {
      const url = await uploadToStorage(
        asset.uri,
        STORAGE_PATHS.avatar(artist.id),
        "image/jpeg"
      );
      await updateArtistProfile(artist.id, { avatarUrl: url });
      // Update Zustand so the header avatar refreshes immediately
      if (user) setUser({ ...user, avatarUrl: url } as typeof user);
    } catch (err: any) {
      Alert.alert(t("artistSettings.index.uploadFailed"), err.message ?? t("artistSettings.index.avatarError"));
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleCoverUpload = async () => {
    if (!artist) return;
    const asset = await pickMedia("images", false);
    if (!asset) return;

    setCoverUploading(true);
    try {
      const url = await uploadToStorage(
        asset.uri,
        STORAGE_PATHS.cover(artist.id),
        "image/jpeg"
      );
      await updateArtistProfile(artist.id, { coverImageUrl: url });
      if (user) setUser({ ...user, coverImageUrl: url } as typeof user);
    } catch (err: any) {
      Alert.alert(t("artistSettings.index.uploadFailed"), err.message ?? t("artistSettings.index.coverError"));
    } finally {
      setCoverUploading(false);
    }
  };

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const handleDeleteAccount = () => {
    Alert.alert(
      t("artistSettings.index.deleteAccountTitle"),
      t("artistSettings.index.deleteAccountBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("artistSettings.index.continue"), style: "destructive", onPress: () => setDeleteModalVisible(true) },
      ]
    );
  };

  const handleAccountDeleted = () => {
    setDeleteModalVisible(false);
    clearUser();
    router.replace("/(public)/explore");
  };

  const handleSignOut = async () => {
    Alert.alert(t("artistSettings.index.signOutTitle"), t("artistSettings.index.signOutBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("artistSettings.index.signOut"),
        style: "destructive",
        onPress: async () => {
          await signOut();
          clearUser();
          router.replace("/(auth)/welcome");
        },
      },
    ]);
  };

  const handleBookingToggle = async () => {
    if (!artist || bookingToggling) return;
    const next = !artist.isAcceptingRequests;
    setBookingToggling(true);
    try {
      await updateArtistProfile(artist.id, { isAcceptingRequests: next });
      if (user) setUser({ ...user, isAcceptingRequests: next } as typeof user);
    } catch (err: any) {
      Alert.alert(t("artistSettings.index.updateFailed"), err.message ?? t("artistSettings.index.bookingError"));
    } finally {
      setBookingToggling(false);
    }
  };

  if (!artist) return null;


  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      <ScrollView testID="settings-scroll-view" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 24 }}>
          {t("artistSettings.index.title")}
        </Text>

        {/* Profile header — tap avatar to change it */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 24 }}>
          <TouchableOpacity accessibilityRole="button" onPress={handleAvatarUpload} disabled={avatarUploading}>
            <View>
              <Avatar uri={artist.avatarUrl} name={artist.displayName} size="lg" />
              {avatarUploading && (
                <View style={{
                  position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.6)",
                  borderRadius: 999, alignItems: "center", justifyContent: "center",
                }}>
                  <ActivityIndicator color="#E8553F" />
                </View>
              )}
              {/* Camera badge */}
              {!avatarUploading && (
                <View style={{
                  position: "absolute", bottom: 0, right: 0,
                  backgroundColor: "#C8402B", borderRadius: 10, width: 20, height: 20,
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={{ fontSize: 10 }}>📷</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "700" }}>
              {artist.displayName}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 13 }}>{artist.email}</Text>
            <Text style={{ color: "#A39C90", fontSize: 13 }}>
              📍 {artist.baseCity}, {artist.baseCountry}
            </Text>
          </View>
        </View>

        {/* Account */}
        <Card style={{ marginBottom: 16 }}>
          <SettingRow
            emoji="👤"
            label={t("artistSettings.index.editProfile")}
            subtitle={t("artistSettings.index.editProfileSubtitle")}
            onPress={() => router.push("/(artist)/settings/edit-profile" as any)}
          />
          <SettingRow
            emoji="🖼️"
            label={t("artistSettings.index.coverPhoto")}
            subtitle={coverUploading ? t("artistSettings.index.uploading") : t("artistSettings.index.coverPhotoSubtitle")}
            onPress={coverUploading ? undefined : handleCoverUpload}
            rightElement={coverUploading ? <ActivityIndicator color="#E8553F" size="small" /> : undefined}
          />
          <SettingRow
            emoji="📍"
            label={t("artistSettings.index.baseLocation")}
            subtitle={`${artist.baseCity}, ${artist.baseCountry}`}
            onPress={() => router.push("/(artist)/settings/base-location" as any)}
          />
          <SettingRow
            emoji="💰"
            label={t("artistSettings.index.pricing")}
            subtitle={`${formatMoney(artist.priceRangeMin, artist.currency)}–${formatMoney(artist.priceRangeMax, artist.currency)}`}
            onPress={() => router.push("/(artist)/settings/pricing" as any)}
          />
          <SettingRow
            emoji="💳"
            label={t("payouts.row")}
            subtitle={t(artist.depositsEnabled ? "payouts.rowSubtitle.ready" : "payouts.rowSubtitle.none")}
            onPress={() => router.push("/(artist)/settings/payouts" as any)}
            rightElement={
              <Badge label={artist.depositsEnabled ? t("artistSettings.index.on") : t("artistSettings.index.off")} variant={artist.depositsEnabled ? "success" : "neutral"} size="sm" />
            }
          />
        </Card>

        {/* Integrations */}
        <Card style={{ marginBottom: 16 }}>
          <View style={{ paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#26231F" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#EDE6DA", fontSize: 15, fontWeight: "700" }}>{t("artistSettings.index.calendar")}</Text>
            </View>
          </View>
          {/* Only Google Calendar is live. WhatsApp, Instagram, TikTok, Google Chat and
              email integrations are not built yet, so they stay hidden until they work
              (app store reviewers reject features that do nothing). */}
          <SettingRow
            emoji="📅"
            label={t("artistSettings.index.googleCalendar")}
            subtitle={calendarConnected ? t("artistSettings.index.connected") : t("artistSettings.index.notConnected")}
            onPress={() => {
              if (calendarConnected) {
                Alert.alert(
                  t("artistSettings.index.disconnectCalendarTitle"),
                  t("artistSettings.index.disconnectCalendarBody"),
                  [
                    { text: t("common.cancel"), style: "cancel" },
                    { text: t("artistSettings.index.disconnect"), style: "destructive", onPress: disconnectGoogleCalendar },
                  ]
                );
              } else {
                connectGoogleCalendar();
              }
            }}
            rightElement={
              <Badge label={calendarConnected ? t("artistSettings.index.on") : t("artistSettings.index.off")} variant={calendarConnected ? "success" : "neutral"} size="sm" />
            }
          />
        </Card>

        {/* Booking */}
        <Card style={{ marginBottom: 16 }}>
          <SettingRow
            emoji="📬"
            label={t("artistSettings.index.acceptBookings")}
            subtitle={bookingToggling ? t("artistSettings.index.updating") : t("artistSettings.index.acceptBookingsSubtitle")}
            rightElement={
              <Switch
                value={artist.isAcceptingRequests}
                onValueChange={handleBookingToggle}
                disabled={bookingToggling}
                trackColor={{ false: "#34302B", true: "#E8553F" }}
                thumbColor="#EDE6DA"
              />
            }
          />
          <SettingRow
            emoji="🔔"
            label={t("artistSettings.index.notifications")}
            onPress={() => router.push("/(artist)/settings/notifications" as any)}
          />
          <SettingRow
            emoji="🌐"
            label={t("artistSettings.index.language")}
            onPress={() => router.push("/(artist)/settings/language" as any)}
          />
        </Card>

        {/* Legal */}
        <Card style={{ marginBottom: 16 }}>
          <SettingRow
            emoji="🔒"
            label={t("artistSettings.index.privacyPolicy")}
            onPress={() => openLegal("privacy")}
          />
          <SettingRow
            emoji="📄"
            label={t("artistSettings.index.terms")}
            onPress={() => openLegal("terms")}
          />
        </Card>

        <MadeByOddfox />

        {/* Sign out */}
        <TouchableOpacity accessibilityRole="button"
          testID="sign-out-button"
          onPress={handleSignOut}
          style={{ backgroundColor: "#450a0a", borderRadius: 14, padding: 16, alignItems: "center", marginBottom: 12 }}
        >
          <Text style={{ color: "#ef4444", fontSize: 15, fontWeight: "700" }}>
            {t("artistSettings.index.signOut")}
          </Text>
        </TouchableOpacity>

        {/* Delete account */}
        <TouchableOpacity accessibilityRole="button"
          onPress={handleDeleteAccount}
          style={{ padding: 16, alignItems: "center" }}
        >
          <Text style={{ color: "#8A8378", fontSize: 13 }}>
            {t("artistSettings.index.deleteAccount")}
          </Text>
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
