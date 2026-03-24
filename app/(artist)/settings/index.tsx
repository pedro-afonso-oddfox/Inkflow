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
import { signOut, deleteAccount } from "@services/firebase/auth";
import { updateArtistProfile } from "@services/firebase/firestore";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { useGoogleCalendar } from "@hooks/useGoogleCalendar";
import { CHANNEL_LABELS, STORAGE_PATHS } from "@utils/constants";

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
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#252525" }}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <Text style={{ fontSize: 22 }}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: "#FAFAFA", fontSize: 15 }}>{label}</Text>
        {subtitle && <Text style={{ color: "#525252", fontSize: 12, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {rightElement || (onPress && <Text style={{ color: "#525252", fontSize: 18 }}>›</Text>)}
    </TouchableOpacity>
  );
}

export default function ArtistSettingsScreen() {
  const artist = useAuthStore(selectArtistProfile);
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
      Alert.alert("Upload failed", err.message ?? "Could not update profile photo");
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
      Alert.alert("Upload failed", err.message ?? "Could not update cover photo");
    } finally {
      setCoverUploading(false);
    }
  };

  const handleDeleteAccount = () => {
    // Two-step confirmation: first an alert, then a password prompt
    Alert.alert(
      "Delete Account",
      "This will permanently delete your account and all associated data. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: () => {
            // Second step: prompt for password to re-authenticate
            let password = "";
            Alert.prompt(
              "Confirm Password",
              "Enter your password to confirm account deletion.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete Forever",
                  style: "destructive",
                  onPress: async (input?: string) => {
                    if (!input) return;
                    try {
                      await deleteAccount(input);
                      clearUser();
                      router.replace("/(public)/explore");
                    } catch (err: any) {
                      const msg = err.code === "auth/wrong-password" || err.code === "auth/invalid-credential"
                        ? "Incorrect password."
                        : (err.message ?? "Could not delete account.");
                      Alert.alert("Deletion failed", msg);
                    }
                  },
                },
              ],
              "secure-text"
            );
          },
        },
      ]
    );
  };

  const handleSignOut = async () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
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
      Alert.alert("Update failed", err.message ?? "Could not update booking availability");
    } finally {
      setBookingToggling(false);
    }
  };

  if (!artist) return null;

  const connectedCount = Object.values(artist.integrations).filter((i) => i.connected).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      <ScrollView testID="settings-scroll-view" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={{ color: "#FAFAFA", fontSize: 22, fontWeight: "800", marginBottom: 24 }}>
          Settings
        </Text>

        {/* Profile header — tap avatar to change it */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 24 }}>
          <TouchableOpacity onPress={handleAvatarUpload} disabled={avatarUploading}>
            <View>
              <Avatar uri={artist.avatarUrl} name={artist.displayName} size="lg" />
              {avatarUploading && (
                <View style={{
                  position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.6)",
                  borderRadius: 999, alignItems: "center", justifyContent: "center",
                }}>
                  <ActivityIndicator color="#9333ea" />
                </View>
              )}
              {/* Camera badge */}
              {!avatarUploading && (
                <View style={{
                  position: "absolute", bottom: 0, right: 0,
                  backgroundColor: "#9333ea", borderRadius: 10, width: 20, height: 20,
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={{ fontSize: 10 }}>📷</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#FAFAFA", fontSize: 18, fontWeight: "700" }}>
              {artist.displayName}
            </Text>
            <Text style={{ color: "#A3A3A3", fontSize: 13 }}>{artist.email}</Text>
            <Text style={{ color: "#A3A3A3", fontSize: 13 }}>
              📍 {artist.baseCity}, {artist.baseCountry}
            </Text>
          </View>
        </View>

        {/* Account */}
        <Card style={{ marginBottom: 16 }}>
          <SettingRow
            emoji="👤"
            label="Edit Profile"
            subtitle="Name, bio, styles, price range"
            onPress={() => router.push("/(artist)/settings/edit-profile" as any)}
          />
          <SettingRow
            emoji="🖼️"
            label="Cover Photo"
            subtitle={coverUploading ? "Uploading..." : "Shown at the top of your public profile"}
            onPress={coverUploading ? undefined : handleCoverUpload}
            rightElement={coverUploading ? <ActivityIndicator color="#9333ea" size="small" /> : undefined}
          />
          <SettingRow
            emoji="📍"
            label="Base Location"
            subtitle={`${artist.baseCity}, ${artist.baseCountry}`}
            onPress={() => router.push("/(artist)/settings/base-location" as any)}
          />
          <SettingRow
            emoji="💰"
            label="Pricing"
            subtitle={`$${artist.priceRangeMin}–$${artist.priceRangeMax} ${artist.currency}`}
            onPress={() => router.push("/(artist)/settings/pricing" as any)}
          />
        </Card>

        {/* Integrations */}
        <Card style={{ marginBottom: 16 }}>
          <View style={{ paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#252525" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#FAFAFA", fontSize: 15, fontWeight: "700" }}>Integrations</Text>
              <Badge label={`${connectedCount}/6 connected`} variant={connectedCount > 0 ? "success" : "neutral"} size="sm" />
            </View>
          </View>
          {Object.entries(artist.integrations).map(([key, integration]) => {
            const isGCal = key === "googleCalendar";
            const emoji = key === "whatsapp" ? "💚" : key === "instagram" ? "📸" : key === "tiktok" ? "🎵" : key === "googleCalendar" ? "📅" : key === "googleChat" ? "💬" : "📧";

            const handlePress = isGCal
              ? () => {
                  if (calendarConnected) {
                    Alert.alert(
                      "Disconnect Google Calendar?",
                      "Your slots will no longer sync.",
                      [
                        { text: "Cancel", style: "cancel" },
                        { text: "Disconnect", style: "destructive", onPress: disconnectGoogleCalendar },
                      ]
                    );
                  } else {
                    connectGoogleCalendar();
                  }
                }
              : () => Alert.alert(
                  `Connect ${CHANNEL_LABELS[key] ?? key}`,
                  `OAuth flow for ${CHANNEL_LABELS[key] ?? key} will open here. Requires backend Cloud Functions setup.`
                );

            return (
              <SettingRow
                key={key}
                emoji={emoji}
                label={CHANNEL_LABELS[key] ?? key}
                subtitle={integration.connected ? "Connected ✓" : "Not connected"}
                onPress={handlePress}
                rightElement={
                  <Badge label={integration.connected ? "On" : "Off"} variant={integration.connected ? "success" : "neutral"} size="sm" />
                }
              />
            );
          })}
        </Card>

        {/* Booking */}
        <Card style={{ marginBottom: 16 }}>
          <SettingRow
            emoji="📬"
            label="Accept Bookings"
            subtitle={bookingToggling ? "Updating..." : "Toggle your availability"}
            rightElement={
              <Switch
                value={artist.isAcceptingRequests}
                onValueChange={handleBookingToggle}
                disabled={bookingToggling}
                trackColor={{ false: "#2E2E2E", true: "#9333ea" }}
                thumbColor="#FAFAFA"
              />
            }
          />
          <SettingRow
            emoji="🔔"
            label="Notifications"
            onPress={() => router.push("/(artist)/settings/notifications" as any)}
          />
          <SettingRow
            emoji="🌐"
            label="Language"
            onPress={() => router.push("/(artist)/settings/language" as any)}
          />
        </Card>

        {/* Sign out */}
        <TouchableOpacity
          testID="sign-out-button"
          onPress={handleSignOut}
          style={{ backgroundColor: "#450a0a", borderRadius: 14, padding: 16, alignItems: "center", marginBottom: 12 }}
        >
          <Text style={{ color: "#ef4444", fontSize: 15, fontWeight: "700" }}>
            Sign Out
          </Text>
        </TouchableOpacity>

        {/* Delete account */}
        <TouchableOpacity
          onPress={handleDeleteAccount}
          style={{ padding: 16, alignItems: "center" }}
        >
          <Text style={{ color: "#525252", fontSize: 13 }}>
            Delete Account
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
