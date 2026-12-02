/**
 * CLIENT NOTIFICATION PREFERENCES SCREEN
 *
 * Lets clients control which push notifications they receive.
 * Preferences are saved under `notificationPreferences` in the
 * client's Firestore document. Cloud Functions check these flags
 * before sending any push.
 */

import React, { useState } from "react";
import {
  View, Text, Switch, ScrollView, TouchableOpacity, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuthStore, selectClientProfile } from "@stores/authStore";
import { updateClientProfile } from "@services/firebase/firestore";
import { Button } from "@components/ui";
import { useTranslation } from "react-i18next";

interface Prefs {
  bookingConfirmed: boolean;
  bookingReminder: boolean;
  newMessage: boolean;
  artistTripNearby: boolean;
  loyaltyReward: boolean;
  marketingUpdates: boolean;
}

const DEFAULT_PREFS: Prefs = {
  bookingConfirmed: true,
  bookingReminder: true,
  newMessage: true,
  artistTripNearby: true,
  loyaltyReward: true,
  marketingUpdates: false,
};

const ROWS: { key: keyof Prefs; labelKey: string; subtitleKey: string }[] = [
  { key: "bookingConfirmed",  labelKey: "clientProfile.notif.bookingConfirmed",  subtitleKey: "clientProfile.notif.bookingConfirmedSub" },
  { key: "bookingReminder",   labelKey: "clientProfile.notif.bookingReminder",   subtitleKey: "clientProfile.notif.bookingReminderSub" },
  { key: "newMessage",        labelKey: "clientProfile.notif.newMessage",        subtitleKey: "clientProfile.notif.newMessageSub" },
  { key: "artistTripNearby",  labelKey: "clientProfile.notif.artistTripNearby",  subtitleKey: "clientProfile.notif.artistTripNearbySub" },
  { key: "loyaltyReward",     labelKey: "clientProfile.notif.loyaltyReward",     subtitleKey: "clientProfile.notif.loyaltyRewardSub" },
  { key: "marketingUpdates",  labelKey: "clientProfile.notif.marketingUpdates",  subtitleKey: "clientProfile.notif.marketingUpdatesSub" },
];

export default function ClientNotificationsScreen() {
  const { t } = useTranslation();
  const client = useAuthStore(selectClientProfile);
  const { setUser, user } = useAuthStore();

  const stored = (client as any)?.notificationPreferences ?? {};
  const [prefs, setPrefs] = useState<Prefs>({ ...DEFAULT_PREFS, ...stored });
  const [isSaving, setIsSaving] = useState(false);

  const toggle = (key: keyof Prefs) =>
    setPrefs((p) => ({ ...p, [key]: !p[key] }));

  const handleSave = async () => {
    if (!client) return;
    setIsSaving(true);
    try {
      await updateClientProfile(client.id, { notificationPreferences: prefs } as any);
      if (user) setUser({ ...user, notificationPreferences: prefs } as unknown as typeof user);
      router.back();
    } catch (err: any) {
      Alert.alert(t("clientProfile.saveFailedTitle"), err.message ?? t("clientProfile.savePrefsError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.back()}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>{t("clientProfile.back")}</Text>
          </TouchableOpacity>
          <Text style={{ color: "#EDE6DA", fontSize: 18, fontWeight: "800" }}>{t("clientProfile.notifications")}</Text>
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
          {t("clientProfile.savePreferences")}
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
