/**
 * NEW SLOT SCREEN
 *
 * Form to create a new availability slot.
 * 📚 LESSON: Date/time pickers are platform-specific in React Native.
 * For simplicity here we use text inputs. In production, use
 * @react-native-community/datetimepicker for a native date picker.
 */

import { FALLBACK_CURRENCY } from "@utils/money";
import React, { useMemo, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Alert,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Input, Badge, DatePickerInput } from "@components/ui";
import { useCreateSlot } from "@hooks/useSlots";
import { useGoogleCalendar } from "@hooks/useGoogleCalendar";
import { useTranslation } from "react-i18next";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { updateSlot } from "@services/firebase/firestore";
import { SlotStatus } from "@/types/models";
import { SESSION_TYPES } from "@utils/constants";
import { addHours, parseISO, format, startOfDay } from "date-fns";

const makeSchema = (t: (key: string) => string) =>
  z.object({
    date: z.date({ required_error: t("artistSlots.new.errors.dateRequired") })
      .min(startOfDay(new Date()), t("artistSlots.new.errors.datePast")),
    time: z.string().min(1, t("artistSlots.new.errors.timeRequired")),
    city: z.string().min(2, t("artistSlots.new.errors.cityRequired")),
    country: z.string().min(2, t("artistSlots.new.errors.countryRequired")),
    studioName: z.string().optional(),
    notes: z.string().optional(),
    depositRequired: z.string().optional(),
  });
type FormData = z.infer<ReturnType<typeof makeSchema>>;

const SESSION_TYPE_OPTIONS = Object.entries(SESSION_TYPES);

export default function NewSlotScreen() {
  const artist = useAuthStore(selectArtistProfile);
  const { t } = useTranslation();
  const [selectedSessionType, setSelectedSessionType] = useState<keyof typeof SESSION_TYPES>("full_day");
  const createSlotMutation = useCreateSlot();
  const { isConnected: calendarConnected, createCalendarEvent } = useGoogleCalendar();
  const schema = useMemo(() => makeSchema(t), [t]);

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: undefined as unknown as Date,
      time: "10:00",
      city: artist?.baseCity ?? "",
      country: artist?.baseCountry ?? "",
      studioName: "",
      notes: "",
      depositRequired: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    if (!artist) return;
    try {
      const startTime = parseISO(`${format(data.date, "yyyy-MM-dd")}T${data.time}:00`);
      const sessionInfo = SESSION_TYPES[selectedSessionType];
      const endTime = addHours(startTime, sessionInfo.hours);

      const slotId = await createSlotMutation.mutateAsync({
        artistId: artist.id,
        tripId: null,
        startTime,
        endTime,
        durationMinutes: sessionInfo.hours * 60,
        status: SlotStatus.AVAILABLE,
        sessionType: selectedSessionType,
        location: {
          city: data.city,
          country: data.country,
          studioName: data.studioName || null,
          coordinates: null,
          address: null,
          isVirtual: false,
        },
        depositRequired: data.depositRequired ? Number(data.depositRequired) : null,
        currency: artist?.currency ?? FALLBACK_CURRENCY,
        notes: data.notes ?? "",
        googleCalendarEventId: null,
      });

      // If Google Calendar is connected, create the event and save its ID back to the slot
      if (calendarConnected && slotId) {
        const gcalEventId = await createCalendarEvent({
          title: `${t(`artistSlots.sessionTypes.${selectedSessionType}`)} — ${data.studioName || data.city}`,
          startTime,
          endTime,
          location: data.studioName
            ? `${data.studioName}, ${data.city}, ${data.country}`
            : `${data.city}, ${data.country}`,
          description: data.notes,
        });
        if (gcalEventId) {
          await updateSlot(slotId, { googleCalendarEventId: gcalEventId });
        }
      }

      Alert.alert(
        `${t("artistSlots.new.createdTitle")} 📅`,
        calendarConnected
          ? t("artistSlots.new.createdBodySynced")
          : t("artistSlots.new.createdBody"),
        [{ text: t("artistSlots.new.ok"), onPress: () => router.replace("/(artist)/slots") }]
      );
    } catch {
      Alert.alert(t("artistAppointments.errorTitle"), t("artistSlots.new.createError"));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView testID="slot-scroll-view" contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity accessibilityRole="button" onPress={() => router.replace("/(artist)/slots")} style={{ marginBottom: 24 }}>
            <Text style={{ color: "#F07A66", fontSize: 16 }}>← {t("common.back")}</Text>
          </TouchableOpacity>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 32 }}>
            <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 26, fontWeight: "800" }}>
              {t("artistSlots.new.title")}
            </Text>
            {calendarConnected && (
              <Badge label={`📅 ${t("artistSlots.new.calSync")}`} variant="success" size="sm" />
            )}
          </View>

          {/* Session type */}
          <Text style={{ color: "#A39C90", fontSize: 13, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12 }}>
            {t("artistSlots.new.sessionType")}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
            {SESSION_TYPE_OPTIONS.map(([key, info]) => (
              <TouchableOpacity accessibilityRole="button"
                key={key}
                onPress={() => setSelectedSessionType(key as keyof typeof SESSION_TYPES)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: selectedSessionType === key ? "#E8553F" : "#34302B",
                  backgroundColor: selectedSessionType === key ? "#3A1D17" : "#1C1A18",
                }}
              >
                <Text style={{ color: selectedSessionType === key ? "#F2A595" : "#EDE6DA", fontSize: 14, fontWeight: "700" }}>
                  {t(`artistSlots.sessionTypes.${key}`)}
                </Text>
                <Text style={{ color: "#8A8378", fontSize: 11 }}>{t("artistSlots.hours", { hours: info.hours })}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Controller
            control={control}
            name="date"
            render={({ field: { onChange, value } }) => (
              <DatePickerInput
                testID="slot-date"
                label={t("artistSlots.new.date")}
                placeholder={t("artistSlots.new.datePlaceholder")}
                value={value}
                onChange={onChange}
                minimumDate={startOfDay(new Date())}
                error={errors.date?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="time"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("artistSlots.new.startTime")}
                placeholder="10:00"
                hint={t("artistSlots.new.startTimeHint")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.time?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="city"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input label={t("artistSlots.new.city")} placeholder={t("artistSlots.new.cityPlaceholder")} value={value} onChangeText={onChange} onBlur={onBlur} error={errors.city?.message} />
            )}
          />

          <Controller
            control={control}
            name="country"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input label={t("artistSlots.new.country")} placeholder={t("artistSlots.new.countryPlaceholder")} value={value} onChangeText={onChange} onBlur={onBlur} error={errors.country?.message} />
            )}
          />

          <Controller
            control={control}
            name="studioName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input label={t("artistSlots.new.studioName")} placeholder={t("artistSlots.new.studioNamePlaceholder")} value={value} onChangeText={onChange} onBlur={onBlur} />
            )}
          />

          <Controller
            control={control}
            name="depositRequired"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("artistSlots.new.deposit")}
                placeholder={t("artistSlots.new.depositPlaceholder")}
                keyboardType="numeric"
                hint={
                  artist?.depositsEnabled
                    ? t("artistSlots.new.depositHint", { currency: artist?.currency ?? FALLBACK_CURRENCY })
                    : `${t("artistSlots.new.depositHint", { currency: artist?.currency ?? FALLBACK_CURRENCY })}. ${t("payouts.slotWarning")}`
                }
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            )}
          />

          <Controller
            control={control}
            name="notes"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label={t("artistSlots.new.notes")}
                placeholder={t("artistSlots.new.notesPlaceholder")}
                multiline
                numberOfLines={3}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                style={{ height: 80, textAlignVertical: "top" }}
              />
            )}
          />

          <Button
            testID="slot-submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={createSlotMutation.isPending}
            onPress={handleSubmit(onSubmit)}
            style={{ marginTop: 8 }}
          >
            {t("artistSlots.new.submit")} 📅
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
