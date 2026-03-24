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

const ROWS: { key: keyof Prefs; label: string; subtitle: string }[] = [
  { key: "newBookingRequest", label: "New Booking Request", subtitle: "When a client requests to book a slot" },
  { key: "bookingConfirmed",  label: "Booking Confirmed",   subtitle: "When you confirm a client request" },
  { key: "newMessage",        label: "New Message",         subtitle: "When a client sends you a message" },
  { key: "sessionReminder",   label: "Session Reminder",    subtitle: "1 hour before an upcoming session" },
  { key: "tripLikes",         label: "Trip Engagement",     subtitle: "When clients interact with your trips" },
  { key: "marketingUpdates",  label: "InkFlow Updates",     subtitle: "New features and announcements" },
];

export default function ArtistNotificationsScreen() {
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
