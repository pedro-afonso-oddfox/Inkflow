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

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Avatar, Card, Badge } from "@components/ui";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { signOut } from "@services/firebase/auth";
import { DeleteAccountModal } from "@components/ui/DeleteAccountModal";
import { updateClientProfile } from "@services/firebase/firestore";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { TattooStyle } from "@/types/models";
import { STORAGE_PATHS } from "@utils/constants";
import { useTranslation } from "react-i18next";
import { openLegal } from "@utils/legal";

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
        <Text style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800", marginBottom: 24 }}>
          {t("clientProfile.title")}
        </Text>

        {/* Avatar — tappable */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 28 }}>
          <TouchableOpacity onPress={handleAvatarUpload} disabled={avatarUploading}>
            <View>
              <Avatar uri={client.avatarUrl} name={client.displayName} size="xl" />
              {avatarUploading && (
                <View style={{
                  position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.6)",
                  borderRadius: 999, alignItems: "center", justifyContent: "center",
                }}>
                  <ActivityIndicator color="#E8553F" />
                </View>
              )}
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
            <Text style={{ color: "#EDE6DA", fontSize: 20, fontWeight: "700" }}>
              {client.displayName}
            </Text>
            <Text style={{ color: "#A39C90", fontSize: 14 }}>{client.email}</Text>
            {client.phone && <Text style={{ color: "#A39C90", fontSize: 14 }}>{client.phone}</Text>}
            <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 4 }}>
              {t("clientProfile.tapPhoto")}
            </Text>
          </View>
        </View>

        {/* Loyalty points */}
        {client.gamification.loyaltyPoints > 0 && (
          <Card style={{ marginBottom: 20, flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Text style={{ fontSize: 32 }}>⭐</Text>
            <View>
              <Text style={{ color: "#f59e0b", fontSize: 20, fontWeight: "800" }}>
                {client.gamification.loyaltyPoints}
              </Text>
              <Text style={{ color: "#A39C90", fontSize: 13 }}>{t("clientProfile.loyaltyPoints")}</Text>
            </View>
          </Card>
        )}

        {/* Preferred Styles */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 }}>
            {t("clientProfile.preferredStyles")}
          </Text>
          {stylesChanged && (
            <TouchableOpacity onPress={saveStyles} disabled={savingStyles}>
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
              <TouchableOpacity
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
          <TouchableOpacity
            testID="edit-profile-row"
            style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#26231F", flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => router.push("/(client)/profile/edit" as any)}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}>✏️  {t("clientProfile.editNamePhone")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="notifications-row"
            style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#26231F", flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => router.push("/(client)/profile/notifications" as any)}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}>🔔  {t("clientProfile.notifications")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="loyalty-row"
            style={{ paddingVertical: 14, flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => router.push("/(client)/loyalty")}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}>⭐  {t("clientProfile.loyaltyRewards")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
        </Card>

        {/* Legal */}
        <Card style={{ marginBottom: 20 }}>
          <TouchableOpacity
            testID="privacy-row"
            style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#26231F", flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => openLegal("privacy")}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}>🔒  {t("clientProfile.privacyPolicy")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="terms-row"
            style={{ paddingVertical: 14, flexDirection: "row", justifyContent: "space-between" }}
            onPress={() => openLegal("terms")}
          >
            <Text style={{ color: "#EDE6DA", fontSize: 15 }}>📄  {t("clientProfile.termsOfService")}</Text>
            <Text style={{ color: "#8A8378", fontSize: 18 }}>›</Text>
          </TouchableOpacity>
        </Card>

        {/* Sign out */}
        <TouchableOpacity
          onPress={handleSignOut}
          style={{ backgroundColor: "#450a0a", borderRadius: 14, padding: 16, alignItems: "center", marginBottom: 12 }}
        >
          <Text style={{ color: "#ef4444", fontSize: 15, fontWeight: "700" }}>{t("clientProfile.signOut")}</Text>
        </TouchableOpacity>

        {/* Delete account */}
        <TouchableOpacity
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
