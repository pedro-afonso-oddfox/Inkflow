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

import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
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
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { dateLocale } from "@utils/dateLocale";

const makeSchema = (t: TFunction) =>
  z.object({
    tattooDescription: z
      .string()
      .min(10, t("bookingRequest.errors.descriptionMin"))
      .max(2000, t("bookingRequest.errors.descriptionMax")),
    bodyPlacement: z
      .string()
      .min(2, t("bookingRequest.errors.placementMin"))
      .max(200, t("bookingRequest.errors.placementMax")),
    estimatedSizeCm: z.string().optional(),
    budget: z.string().optional(),
    clientNotes: z.string().max(1000, t("bookingRequest.errors.notesMax")).optional(),
  });
type FormData = z.infer<ReturnType<typeof makeSchema>>;

const CHANNELS = [
  MessagingChannel.IN_APP,
  MessagingChannel.WHATSAPP,
  MessagingChannel.INSTAGRAM,
  MessagingChannel.EMAIL,
];

const SESSION_TYPE_KEYS: Record<string, string> = {
  full_day: "bookingRequest.sessionTypes.full_day",
  half_day: "bookingRequest.sessionTypes.half_day",
  flash: "bookingRequest.sessionTypes.flash",
  consultation: "bookingRequest.sessionTypes.consultation",
};

export default function AppointmentRequestScreen() {
  const { t } = useTranslation();
  const schema = useMemo(() => makeSchema(t), [t]);
  const channelLabel = (channel: string) =>
    t(`bookingRequest.channels.${channel}`, { defaultValue: CHANNEL_LABELS[channel] });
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
      Alert.alert(t("bookingRequest.maxRefsTitle"), t("bookingRequest.maxRefsBody"));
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
        `${t("bookingRequest.notifTitle")} 🎨`,
        t("bookingRequest.notifBody", { name: user.displayName }),
        { type: "new_booking_request" }
      );

      Alert.alert(
        `${t("bookingRequest.sentTitle")} 🎉`,
        t("bookingRequest.sentBody", {
          name: artist?.displayName ?? t("bookingRequest.theArtist"),
          channel: channelLabel(preferredChannel),
        }),
        [{ text: t("bookingRequest.ok"), onPress: () => router.replace("/(client)/appointments") }]
      );
    } catch {
      setIsUploadingRefs(false);
      Alert.alert(t("bookingRequest.errorTitle"), t("bookingRequest.errorBody"));
    }
  };

  const isLoading = requestMutation.isPending || isUploadingRefs;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView testID="booking-scroll" contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ marginBottom: 24 }}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
          </TouchableOpacity>

          <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 26, fontWeight: "800", marginBottom: 4 }}>
            {t("bookingRequest.title")}
          </Text>
          {artist && (
            <Text style={{ color: "#A39C90", fontSize: 15, marginBottom: 24 }}>
              {t("bookingRequest.withArtist", { name: artist.displayName })}
            </Text>
          )}

          {/* Selected slot preview */}
          {slot && (
            <View style={{
              backgroundColor: "#1C1A18",
              borderRadius: 14,
              borderWidth: 1,
              borderColor: "#E8553F55",
              padding: 14,
              marginBottom: 24,
            }}>
              <Text style={{ color: "#F07A66", fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                {t("bookingRequest.selectedSlot")}
              </Text>
              <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>
                {format(slot.startTime, "EEEE, d MMMM yyyy", { locale: dateLocale() })}
              </Text>
              <Text style={{ color: "#A39C90", fontSize: 13, marginTop: 2 }}>
                {format(slot.startTime, "p", { locale: dateLocale() })} – {format(slot.endTime, "p", { locale: dateLocale() })}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                <Badge label={SESSION_TYPE_KEYS[slot.sessionType] ? t(SESSION_TYPE_KEYS[slot.sessionType]) : slot.sessionType} variant="purple" size="sm" />
                <Text style={{ color: "#A39C90", fontSize: 12 }}>
                  📍 {slot.location.city}, {slot.location.country}
                </Text>
              </View>
              {slot.depositRequired && (
                <Text style={{ color: "#d97706", fontSize: 12, marginTop: 6 }}>
                  {t("bookingRequest.depositRequired", { amount: formatMoney(slot.depositRequired, slot.currency ?? artist?.currency) })}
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
                label={t("bookingRequest.descriptionLabel")}
                placeholder={t("bookingRequest.descriptionPlaceholder")}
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
                label={t("bookingRequest.placementLabel")}
                placeholder={t("bookingRequest.placementPlaceholder")}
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
                    label={t("bookingRequest.sizeLabel")}
                    placeholder={t("bookingRequest.sizePlaceholder")}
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
                    label={t("bookingRequest.budgetLabel", { currency: artist?.currency ?? FALLBACK_CURRENCY })}
                    placeholder={t("bookingRequest.budgetPlaceholder")}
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
          <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
            {t("bookingRequest.referencesLabel")}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
            {referenceUris.map((uri, i) => (
              <TouchableOpacity accessibilityRole="button"
                accessibilityLabel={t("a11y.removeReference", { n: i + 1 })}
                key={uri}
                onPress={() => removeReference(uri)}
                style={{ position: "relative" }}
              >
                <Image
                  source={{ uri }}
                  style={{ width: 72, height: 72, borderRadius: 10, backgroundColor: "#1C1A18" }}
                  contentFit="cover"
                />
                {/* Remove badge */}
                <View style={{
                  position: "absolute", top: -6, right: -6,
                  backgroundColor: "#ef4444", borderRadius: 10, width: 20, height: 20,
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={{ color: "#EDE6DA", fontSize: 12, fontWeight: "800" }}>✕</Text>
                </View>
              </TouchableOpacity>
            ))}
            {referenceUris.length < 5 && (
              <TouchableOpacity accessibilityRole="button"
                accessibilityLabel={t("a11y.addReference")}
                onPress={handleAddReference}
                style={{
                  width: 72, height: 72, borderRadius: 10,
                  borderWidth: 1.5, borderStyle: "dashed", borderColor: "#34302B",
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 24, color: "#8A8378" }}>+</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Additional notes */}
          <Controller
            control={control}
            name="clientNotes"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("bookingRequest.notesLabel")}
                placeholder={t("bookingRequest.notesPlaceholder")}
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
          <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
            {t("bookingRequest.contactMethod")}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 32 }}>
            {CHANNELS.map((channel) => (
              <TouchableOpacity accessibilityRole="button"
                key={channel}
                onPress={() => setPreferredChannel(channel)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: preferredChannel === channel ? "#E8553F" : "#34302B",
                  backgroundColor: preferredChannel === channel ? "#3A1D17" : "transparent",
                }}
              >
                <Text style={{ color: preferredChannel === channel ? "#F2A595" : "#A39C90", fontSize: 13, fontWeight: "600" }}>
                  {channelLabel(channel)}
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
            {isUploadingRefs ? t("bookingRequest.uploading") : `${t("bookingRequest.submit")} 🚀`}
          </Button>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
