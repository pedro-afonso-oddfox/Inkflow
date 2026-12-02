/**
 * NOTIFICATION PREFERENCES SCREEN
 *
 * Lets artists control which push notifications they receive.
 * Preferences are saved in the user's Firestore document under
 * `notificationPreferences` so they persist across devices.
 *
 * Cloud Functions read these flags before sending a push — if a
 * preference is false the notification is skipped server-side.
 */

import React, { useState } from "react";
import {
  View, Text, Switch, ScrollView, TouchableOpacity, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateArtistProfile } from "@services/firebase/firestore";
import { Button } from "@components/ui";

interface Prefs {
  newBookingRequest: boolean;
  bookingConfirmed: boolean;
  newMessage: boolean;
  sessionReminder: boolean;
  tripLikes: boolean;
  marketingUpdates: boolean;
}

const DEFAULT_PREFS: Prefs = {
  newBookingRequest: true,
  bookingConfirmed: true,
  newMessage: true,
  sessionReminder: true,
  tripLikes: false,
  marketingUpdates: false,
};

const ROWS: { key: keyof Prefs; labelKey: string; subtitleKey: string }[] = [
  { key: "newBookingRequest", labelKey: "artistSettings.notifications.newBookingRequest", subtitleKey: "artistSettings.notifications.newBookingRequestSubtitle" },
  { key: "bookingConfirmed", labelKey: "artistSettings.notifications.bookingConfirmed", subtitleKey: "artistSettings.notifications.bookingConfirmedSubtitle" },
  { key: "newMessage", labelKey: "artistSettings.notifications.newMessage", subtitleKey: "artistSettings.notifications.newMessageSubtitle" },
  { key: "sessionReminder", labelKey: "artistSettings.notifications.sessionReminder", subtitleKey: "artistSettings.notifications.sessionReminderSubtitle" },
  { key: "tripLikes", labelKey: "artistSettings.notifications.tripLikes", subtitleKey: "artistSettings.notifications.tripLikesSubtitle" },
  { key: "marketingUpdates", labelKey: "artistSettings.notifications.marketingUpdates", subtitleKey: "artistSettings.notifications.marketingUpdatesSubtitle" },
];

export default function ArtistNotificationsScreen() {
  const { t } = useTranslation();
  const artist = useAuthStore(selectArtistProfile);
  const { setUser, user } = useAuthStore();

  // Merge stored prefs with defaults so new keys are always present
  const stored = (artist as any)?.notificationPreferences ?? {};
  const [prefs, setPrefs] = useState<Prefs>({ ...DEFAULT_PREFS, ...stored });
  const [isSaving, setIsSaving] = useState(false);

  const toggle = (key: keyof Prefs) =>
    setPrefs((p) => ({ ...p, [key]: !p[key] }));

  const handleSave = async () => {
    if (!artist) return;
    setIsSaving(true);
    try {
      await updateArtistProfile(artist.id, { notificationPreferences: prefs } as any);
      if (user) setUser({ ...user, notificationPreferences: prefs } as unknown as typeof user);
      router.back();
    } catch (err: any) {
      Alert.alert(t("artistSettings.saveFailed"), err.message ?? t("artistSettings.notifications.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.back()}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
          </TouchableOpacity>
          <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>{t("artistSettings.notifications.title")}</Text>
          <View style={{ width: 60 }} />
        </View>

        <View style={{ backgroundColor: "#1C1A18", borderRadius: 14, borderWidth: 1, borderColor: "#34302B", marginBottom: 24 }}>
          {ROWS.map(({ key, labelKey, subtitleKey }, i) => (
            <View
              key={key}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                borderBottomWidth: i < ROWS.length - 1 ? 1 : 0,
                borderBottomColor: "#26231F",
              }}
            >
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={{ color: "#EDE6DA", fontSize: 15 }}>{t(labelKey)}</Text>
                <Text style={{ color: "#8A8378", fontSize: 12, marginTop: 2 }}>{t(subtitleKey)}</Text>
              </View>
              <Switch
                value={prefs[key]}
                onValueChange={() => toggle(key)}
                trackColor={{ false: "#34302B", true: "#E8553F" }}
                thumbColor="#EDE6DA"
              />
            </View>
          ))}
        </View>

        <Button variant="primary" size="lg" fullWidth isLoading={isSaving} onPress={handleSave}>
          {t("artistSettings.notifications.savePreferences")}
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
