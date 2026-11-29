/**
 * APPOINTMENT REQUEST SCREEN
 *
 * 📚 LESSON: This is the most important screen in the booking loop.
 * It brings together several concepts we've built:
 *
 * 1. Dynamic route params — receives `artistId` AND `slotId` from the URL
 * 2. TanStack Query — fetches the chosen slot to show a preview
 * 3. react-hook-form + zod — validates the form before submission
 * 4. useMediaUpload — lets the client attach reference images
 * 5. Firestore mutation — writes the appointment request
 * 6. Local push notification — tells the artist there's a new request
 *
 * Flow:
 *   Artist profile → tap a slot → this screen (with slotId pre-filled)
 *   → fill in description → attach references → Submit
 *   → Firestore write → notification → artist sees it in slots/inbox
 */

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocalSearchParams, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Button, Input, Badge } from "@components/ui";
import { useRequestAppointment } from "@hooks/useSlots";
import { useArtistProfile } from "@hooks/useArtistProfile";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { useAuthStore } from "@stores/authStore";
import { getSlot } from "@services/firebase/firestore";
import { showLocalNotification } from "@services/notifications";
import { AppointmentStatus, MessagingChannel } from "@/types/models";
import { CHANNEL_LABELS, STORAGE_PATHS } from "@utils/constants";
import { formatMoney, FALLBACK_CURRENCY } from "@utils/money";
import { nanoid } from "@/utils/nanoid";
import { format } from "date-fns";

const schema = z.object({
  tattooDescription: z
    .string()
    .min(10, "Please describe your tattoo idea (at least 10 characters)")
    .max(2000, "Description must be under 2000 characters"),
  bodyPlacement: z.string().min(2, "Where on the body?").max(200, "Too long"),
  estimatedSizeCm: z.string().optional(),
  budget: z.string().optional(),
  clientNotes: z.string().max(1000, "Notes must be under 1000 characters").optional(),
});
type FormData = z.infer<typeof schema>;

const CHANNELS = [
  MessagingChannel.IN_APP,
  MessagingChannel.WHATSAPP,
  MessagingChannel.INSTAGRAM,
  MessagingChannel.EMAIL,
];

const SESSION_TYPE_LABELS: Record<string, string> = {
  full_day: "Full Day",
  half_day: "Half Day",
  flash: "Flash",
  consultation: "Consultation",
};

export default function AppointmentRequestScreen() {
  const { artistId, slotId } = useLocalSearchParams<{ artistId: string; slotId?: string }>();
  const { user } = useAuthStore();
  const { data: artist } = useArtistProfile(artistId);
  const requestMutation = useRequestAppointment();
  const { pickMedia, uploadToStorage } = useMediaUpload();

  const [preferredChannel, setPreferredChannel] = useState<MessagingChannel>(MessagingChannel.IN_APP);
  const [referenceUris, setReferenceUris] = useState<string[]>([]);
  const [isUploadingRefs, setIsUploadingRefs] = useState(false);
  // Fetch the chosen slot for the preview card
  const { data: slot } = useQuery({
    queryKey: ["slot", slotId],
    queryFn: () => getSlot(slotId!),
    enabled: !!slotId,
  });

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { tattooDescription: "", bodyPlacement: "", estimatedSizeCm: "", budget: "", clientNotes: "" },
  });

  // ─── Reference Image Upload ───────────────────────────────────────────────────

  const handleAddReference = async () => {
    if (!user) return;
    if (referenceUris.length >= 5) {
      Alert.alert("Max 5 reference images", "Remove one before adding another.");
      return;
    }
    const asset = await pickMedia("images", false);
    if (!asset) return;
    setReferenceUris((prev) => [...prev, asset.uri]);
  };

  const removeReference = (uri: string) => {
    setReferenceUris((prev) => prev.filter((u) => u !== uri));
  };

  // ─── Submit ───────────────────────────────────────────────────────────────────

  const onSubmit = async (data: FormData) => {
    if (!user || !artistId) return;

    try {
      // Upload any reference images first
      let uploadedUrls: string[] = [];
      if (referenceUris.length > 0) {
        setIsUploadingRefs(true);
        uploadedUrls = await Promise.all(
          referenceUris.map((uri) =>
            uploadToStorage(
              uri,
              `appointmentRefs/${user.id}/${nanoid()}.jpg`,
              "image/jpeg"
            )
          )
        );
        setIsUploadingRefs(false);
      }

      await requestMutation.mutateAsync({
        slotId: slotId ?? "",
        artistId,
        clientId: user.id,
        clientName: user.displayName,
        clientAvatarUrl: user.avatarUrl,
        status: AppointmentStatus.REQUESTED,
        tattooDescription: data.tattooDescription,
        tattooStyle: null,
        referenceImageUrls: uploadedUrls,
        bodyPlacement: data.bodyPlacement,
        estimatedSizeCm: data.estimatedSizeCm ? Number(data.estimatedSizeCm) : null,
        budget: data.budget ? Number(data.budget) : null,
        currency: artist?.currency ?? FALLBACK_CURRENCY,
        preferredChannel,
        clientNotes: data.clientNotes ?? "",
        artistNotes: "",
        depositPaid: false,
        depositAmount: null,
        confirmedAt: null,
        completedAt: null,
      });

      // Notify the artist (local notification as a fallback — real push
      // would be sent by a Cloud Function listening to the Firestore write)
      await showLocalNotification(
        "New Booking Request! 🎨",
        `${user.displayName} wants to book a session with you.`,
        { type: "new_booking_request" }
      );

      Alert.alert(
        "Request sent! 🎉",
        `${artist?.displayName ?? "The artist"} will get back to you via ${CHANNEL_LABELS[preferredChannel]}.`,
        [{ text: "OK", onPress: () => router.replace("/(client)/appointments") }]
      );
    } catch {
      setIsUploadingRefs(false);
      Alert.alert("Error", "Could not send request. Please try again.");
    }
  };

  const isLoading = requestMutation.isPending || isUploadingRefs;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView testID="booking-scroll" contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 24 }}>
            <Text style={{ color: "#9333ea", fontSize: 16 }}>← Back</Text>
          </TouchableOpacity>

          <Text style={{ color: "#FAFAFA", fontSize: 26, fontWeight: "800", marginBottom: 4 }}>
            Request Appointment
          </Text>
          {artist && (
            <Text style={{ color: "#A3A3A3", fontSize: 15, marginBottom: 24 }}>
              with {artist.displayName}
            </Text>
          )}

          {/* Selected slot preview */}
          {slot && (
            <View style={{
              backgroundColor: "#1A1A1A",
              borderRadius: 14,
              borderWidth: 1,
              borderColor: "#9333ea55",
              padding: 14,
              marginBottom: 24,
            }}>
              <Text style={{ color: "#9333ea", fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                Selected Slot
              </Text>
              <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700" }}>
                {format(slot.startTime, "EEEE, MMMM d, yyyy")}
              </Text>
              <Text style={{ color: "#A3A3A3", fontSize: 13, marginTop: 2 }}>
                {format(slot.startTime, "h:mm a")} – {format(slot.endTime, "h:mm a")}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                <Badge label={SESSION_TYPE_LABELS[slot.sessionType] ?? slot.sessionType} variant="purple" size="sm" />
                <Text style={{ color: "#A3A3A3", fontSize: 12 }}>
                  📍 {slot.location.city}, {slot.location.country}
                </Text>
              </View>
              {slot.depositRequired && (
                <Text style={{ color: "#d97706", fontSize: 12, marginTop: 6 }}>
                  Deposit required: {formatMoney(slot.depositRequired, slot.currency ?? artist?.currency)}
                </Text>
              )}
            </View>
          )}

          {/* Tattoo description */}
          <Controller
            control={control}
            name="tattooDescription"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="booking-description"
                label="Describe your tattoo idea"
                placeholder="I'd love a geometric wolf on my forearm, about 15cm, blackwork style..."
                multiline
                numberOfLines={4}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.tattooDescription?.message}
                style={{ height: 100, textAlignVertical: "top" }}
              />
            )}
          />

          {/* Body placement */}
          <Controller
            control={control}
            name="bodyPlacement"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                testID="booking-placement"
                label="Body placement"
                placeholder="e.g. Left forearm, right shoulder blade"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.bodyPlacement?.message}
              />
            )}
          />

          {/* Size + budget in a row */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="estimatedSizeCm"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Est. size (cm)"
                    placeholder="e.g. 15"
                    keyboardType="numeric"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                  />
                )}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="budget"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={`Budget (${artist?.currency ?? FALLBACK_CURRENCY})`}
                    placeholder="e.g. 500"
                    keyboardType="numeric"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                  />
                )}
              />
            </View>
          </View>

          {/* Reference images */}
          <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
            Reference Images (optional, max 5)
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
            {referenceUris.map((uri) => (
              <TouchableOpacity
                key={uri}
                onPress={() => removeReference(uri)}
                style={{ position: "relative" }}
              >
                <Image
                  source={{ uri }}
                  style={{ width: 72, height: 72, borderRadius: 10, backgroundColor: "#1A1A1A" }}
                  resizeMode="cover"
                />
                {/* Remove badge */}
                <View style={{
                  position: "absolute", top: -6, right: -6,
                  backgroundColor: "#ef4444", borderRadius: 10, width: 20, height: 20,
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={{ color: "#FAFAFA", fontSize: 12, fontWeight: "800" }}>✕</Text>
                </View>
              </TouchableOpacity>
            ))}
            {referenceUris.length < 5 && (
              <TouchableOpacity
                onPress={handleAddReference}
                style={{
                  width: 72, height: 72, borderRadius: 10,
                  borderWidth: 1.5, borderStyle: "dashed", borderColor: "#2E2E2E",
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 24, color: "#525252" }}>+</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Additional notes */}
          <Controller
            control={control}
            name="clientNotes"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Additional notes (optional)"
                placeholder="Anything else the artist should know..."
                multiline
                numberOfLines={3}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                style={{ height: 80, textAlignVertical: "top" }}
              />
            )}
          />

          {/* Preferred contact channel */}
          <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
            Preferred contact method
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 32 }}>
            {CHANNELS.map((channel) => (
              <TouchableOpacity
                key={channel}
                onPress={() => setPreferredChannel(channel)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: preferredChannel === channel ? "#9333ea" : "#2E2E2E",
                  backgroundColor: preferredChannel === channel ? "#2e1065" : "transparent",
                }}
              >
                <Text style={{ color: preferredChannel === channel ? "#c084fc" : "#A3A3A3", fontSize: 13, fontWeight: "600" }}>
                  {CHANNEL_LABELS[channel]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Button
            testID="booking-submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
            onPress={handleSubmit(onSubmit)}
          >
            {isUploadingRefs ? "Uploading images…" : "Send Request 🚀"}
          </Button>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
