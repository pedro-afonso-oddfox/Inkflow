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

const ROWS: { key: keyof Prefs; label: string; subtitle: string }[] = [
  { key: "bookingConfirmed",  label: "Booking Confirmed",    subtitle: "When an artist confirms your request" },
  { key: "bookingReminder",   label: "Session Reminder",     subtitle: "1 hour before an upcoming session" },
  { key: "newMessage",        label: "New Message",          subtitle: "When an artist sends you a message" },
  { key: "artistTripNearby",  label: "Artist Nearby",        subtitle: "When a saved artist announces a trip near you" },
  { key: "loyaltyReward",     label: "Loyalty Rewards",      subtitle: "When you earn points or unlock a reward" },
  { key: "marketingUpdates",  label: "InkFlow Updates",      subtitle: "New features and announcements" },
];

export default function ClientNotificationsScreen() {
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
      Alert.alert("Save failed", err.message ?? "Could not save preferences.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={{ color: "#9333ea", fontSize: 16 }}>← Back</Text>
          </TouchableOpacity>
          <Text style={{ color: "#FAFAFA", fontSize: 18, fontWeight: "800" }}>Notifications</Text>
          <View style={{ width: 60 }} />
        </View>

        <View style={{ backgroundColor: "#1A1A1A", borderRadius: 14, borderWidth: 1, borderColor: "#2E2E2E", marginBottom: 24 }}>
          {ROWS.map(({ key, label, subtitle }, i) => (
            <View
              key={key}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                borderBottomWidth: i < ROWS.length - 1 ? 1 : 0,
                borderBottomColor: "#252525",
              }}
            >
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={{ color: "#FAFAFA", fontSize: 15 }}>{label}</Text>
                <Text style={{ color: "#525252", fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
              </View>
              <Switch
                value={prefs[key]}
                onValueChange={() => toggle(key)}
                trackColor={{ false: "#2E2E2E", true: "#9333ea" }}
                thumbColor="#FAFAFA"
              />
            </View>
          ))}
        </View>

        <Button variant="primary" size="lg" fullWidth isLoading={isSaving} onPress={handleSave}>
          Save Preferences
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
