/**
 * TRIPS SCREEN — with real Create Trip modal
 *
 * 📚 LESSON: This screen reuses the same modal pattern from the portfolio
 * screen. Instead of navigating to a new route for "create trip", we slide
 * up a Modal from within the same screen. This keeps the trips list visible
 * behind the modal (shows context) and feels faster than a full navigation.
 *
 * The form collects:
 * - Destination city / country
 * - Start and end dates (YYYY-MM-DD text inputs)
 * - Studio name + address (optional)
 * - Banner image (optional, uploaded to Firebase Storage)
 * - Public / draft toggle
 */

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Alert,
  RefreshControl,
  Modal,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, EmptyState, Input, DatePickerInput } from "@components/ui";
import LocationPickerModal, { PickedLocation } from "@components/map/LocationPickerModal";
import { TripCard } from "@components/artist/TripCard";
import { useAuthStore, selectArtistProfile } from "@stores/authStore";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getArtistTrips, createTrip } from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { useArtistSlots } from "@hooks/useSlots";
import { useMediaUpload } from "@hooks/useMediaUpload";
import { useGamification } from "@hooks/useGamification";
import { SlotStatus } from "@/types/models";
import { STORAGE_PATHS } from "@utils/constants";
import { nanoid } from "@/utils/nanoid";
import { startOfDay, addDays } from "date-fns";
import { useTranslation } from "react-i18next";

// Validation messages are i18n keys, translated at display.
const tripSchema = z.object({
  title: z.string().min(2, "artistTrips.titleRequired"),
  destinationCity: z.string().min(2, "artistTrips.cityRequired"),
  destinationCountry: z.string().min(2, "artistTrips.countryRequired"),
  startDate: z.date({ required_error: "artistTrips.startDateRequired" })
    .min(startOfDay(new Date()), "artistTrips.startDatePast"),
  endDate: z.date({ required_error: "artistTrips.endDateRequired" }),
  studioName: z.string().optional(),
  studioAddress: z.string().optional(),
  notes: z.string().optional(),
}).refine(
  (data) => !data.startDate || !data.endDate || data.endDate > data.startDate,
  { message: "artistTrips.endBeforeStart", path: ["endDate"] }
);
type TripForm = z.infer<typeof tripSchema>;

export default function TripsScreen() {
  const { t } = useTranslation();
  const tErr = (m?: string) => (m ? t(m) : undefined);
  const artist = useAuthStore(selectArtistProfile);
  const queryClient = useQueryClient();
  const { pickMedia, uploadToStorage } = useMediaUpload();
  const { award } = useGamification();

  const [showModal, setShowModal] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [bannerUri, setBannerUri] = useState<string | null>(null);
  const [isBannerUploading, setIsBannerUploading] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [pickedLocation, setPickedLocation] = useState<PickedLocation | null>(null);

  const { data: tripsPage, isLoading, refetch, isRefetching } = useQuery({
    queryKey: queryKeys.artistTrips(artist?.id ?? ""),
    queryFn: () => getArtistTrips(artist!.id),
    enabled: !!artist?.id,
  });
  const trips = tripsPage?.data;
  const { data: slots } = useArtistSlots(artist?.id, SlotStatus.AVAILABLE);

  const createMutation = useMutation({
    mutationFn: createTrip,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.artistTrips(artist!.id) });
    },
  });

  const { control, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<TripForm>({
    resolver: zodResolver(tripSchema),
    defaultValues: {
      title: "", destinationCity: "", destinationCountry: "",
      startDate: undefined as unknown as Date,
      endDate: undefined as unknown as Date,
      studioName: "", studioAddress: "", notes: "",
    },
  });

  const handleLocationPicked = (location: PickedLocation) => {
    setPickedLocation(location);
    setValue("studioName", location.name);
    setValue("studioAddress", location.address);
    if (location.city) setValue("destinationCity", location.city);
    if (location.country) setValue("destinationCountry", location.country);
  };

  const getAvailableSlotCount = (tripId: string) =>
    slots?.filter((s) => s.tripId === tripId).length ?? 0;

  const handlePickBanner = async () => {
    const asset = await pickMedia("images", false);
    if (!asset) return;
    setBannerUri(asset.uri);
  };

  const handleCreateTrip = async (data: TripForm) => {
    if (!artist) return;

    try {
      let bannerUrl: string | null = null;

      // Upload banner if one was picked
      if (bannerUri) {
        setIsBannerUploading(true);
        const tripId = nanoid();
        bannerUrl = await uploadToStorage(
          bannerUri,
          STORAGE_PATHS.tripBanners(artist.id, tripId),
          "image/jpeg"
        );
        setIsBannerUploading(false);
      }

      await createMutation.mutateAsync({
        artistId: artist.id,
        title: data.title,
        destinationCity: data.destinationCity,
        destinationCountry: data.destinationCountry,
        startDate: data.startDate,
        endDate: data.endDate,
        studioName: data.studioName || null,
        studioAddress: data.studioAddress || null,
        coordinates: pickedLocation
          ? { latitude: pickedLocation.latitude, longitude: pickedLocation.longitude }
          : null,
        slotIds: [],
        isPublic,
        bannerImageUrl: bannerUrl,
        notes: data.notes ?? "",
      });

      setShowModal(false);
      resetForm();
      // Award XP — FIRST_TRIP badge check is inside awardXP
      if ((tripsPage?.data.length ?? 0) === 0) award("FIRST_TRIP");
      Alert.alert(t("artistTrips.tripAddedTitle"), t("artistTrips.tripAddedBody", { city: data.destinationCity }));
    } catch {
      setIsBannerUploading(false);
      Alert.alert(t("common.error"), t("artistTrips.createError"));
    }
  };

  const resetForm = () => {
    reset();
    setBannerUri(null);
    setIsPublic(true);
    setPickedLocation(null);
  };

  const isSubmitting = createMutation.isPending || isBannerUploading;
  const watchedStartDate = watch("startDate");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#121110" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 }}>
        <View>
          <Text accessibilityRole="header" style={{ color: "#EDE6DA", fontSize: 22, fontWeight: "800" }}>{t("artistTrips.title")}</Text>
          <Text style={{ color: "#A39C90", fontSize: 13 }}>{t("artistTrips.subtitle")}</Text>
        </View>
        <Button variant="primary" size="sm" onPress={() => setShowModal(true)}>
          {t("artistTrips.newTripButton")}
        </Button>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#F07A66" />}
        contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 32 }}
      >
        {trips?.length === 0 ? (
          <EmptyState
            emoji="✈️"
            title={t("artistTrips.emptyTitle")}
            subtitle={t("artistTrips.emptySubtitle")}
            actionLabel={t("artistTrips.addTrip")}
            onAction={() => setShowModal(true)}
          />
        ) : (
          trips?.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              availableSlotsCount={getAvailableSlotCount(trip.id)}
            />
          ))
        )}
      </ScrollView>

      {/* Create Trip Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!isSubmitting) {
            setShowModal(false);
            resetForm();
          }
        }}
      >
        <View style={{ flex: 1, backgroundColor: "#121110" }}>
          {/* Modal header */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1C1A18" }}>
            <TouchableOpacity accessibilityRole="button"
              onPress={() => {
                if (!isSubmitting) {
                  setShowModal(false);
                  resetForm();
                }
              }}
            >
              <Text style={{ color: "#F07A66", fontSize: 16 }}>{t("common.cancel")}</Text>
            </TouchableOpacity>
            <Text style={{ color: "#EDE6DA", fontSize: 16, fontWeight: "700" }}>{t("artistTrips.newTrip")}</Text>
            <View style={{ width: 60 }} />
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
            <ScrollView testID="trip-scroll-view" contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">

              {/* Banner image picker */}
              <TouchableOpacity accessibilityRole="button"
                onPress={handlePickBanner}
                style={{
                  height: 160,
                  backgroundColor: "#1C1A18",
                  borderRadius: 14,
                  overflow: "hidden",
                  marginBottom: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: bannerUri ? 0 : 1.5,
                  borderStyle: "dashed",
                  borderColor: "#34302B",
                }}
              >
                {bannerUri ? (
                  <Image source={{ uri: bannerUri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                ) : (
                  <View style={{ alignItems: "center", gap: 6 }}>
                    <Text style={{ fontSize: 32 }}>🖼️</Text>
                    <Text style={{ color: "#8A8378", fontSize: 13 }}>{t("artistTrips.addBanner")}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Title */}
              <Controller
                control={control}
                name="title"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    testID="trip-title"
                    label={t("artistTrips.tripTitle")}
                    placeholder={t("artistTrips.tripTitlePlaceholder")}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={tErr(errors.title?.message)}
                  />
                )}
              />

              {/* City + Country row */}
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="destinationCity"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <Input
                        testID="trip-city"
                        label={t("artistTrips.city")}
                        placeholder={t("artistTrips.cityPlaceholder")}
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        error={tErr(errors.destinationCity?.message)}
                      />
                    )}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="destinationCountry"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <Input
                        testID="trip-country"
                        label={t("artistTrips.country")}
                        placeholder={t("artistTrips.countryPlaceholder")}
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        error={tErr(errors.destinationCountry?.message)}
                      />
                    )}
                  />
                </View>
              </View>

              {/* Dates row */}
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="startDate"
                    render={({ field: { onChange, value } }) => (
                      <DatePickerInput
                        testID="trip-start-date"
                        label={t("artistTrips.startDate")}
                        placeholder={t("artistTrips.selectDate")}
                        value={value}
                        onChange={onChange}
                        minimumDate={startOfDay(new Date())}
                        error={tErr(errors.startDate?.message)}
                      />
                    )}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Controller
                    control={control}
                    name="endDate"
                    render={({ field: { onChange, value } }) => (
                      <DatePickerInput
                        testID="trip-end-date"
                        label={t("artistTrips.endDate")}
                        placeholder={t("artistTrips.selectDate")}
                        value={value}
                        onChange={onChange}
                        minimumDate={watchedStartDate ? addDays(watchedStartDate, 1) : startOfDay(new Date())}
                        error={tErr(errors.endDate?.message)}
                      />
                    )}
                  />
                </View>
              </View>

              {/* Studio — map picker + manual fallback */}
              <View style={{ marginBottom: 8 }}>
                <Text style={{ color: "#A39C90", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
                  {t("artistTrips.studioLocation")}
                </Text>
                {pickedLocation ? (
                  <View style={{
                    backgroundColor: "#1C1A18", borderRadius: 12,
                    borderWidth: 1, borderColor: "#0d9488",
                    padding: 12, marginBottom: 8,
                    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                  }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#EDE6DA", fontSize: 14, fontWeight: "600" }}>{pickedLocation.name}</Text>
                      <Text style={{ color: "#A39C90", fontSize: 12, marginTop: 2 }}>{pickedLocation.address}</Text>
                    </View>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("a11y.removeLocation")} hitSlop={12} onPress={() => { setPickedLocation(null); setValue("studioName", ""); setValue("studioAddress", ""); }}>
                      <Text style={{ color: "#ef4444", fontSize: 13, marginLeft: 12 }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity accessibilityRole="button"
                    onPress={() => setShowLocationPicker(true)}
                    style={{
                      flexDirection: "row", alignItems: "center", justifyContent: "center",
                      gap: 8, padding: 14, borderRadius: 12,
                      borderWidth: 1.5, borderStyle: "dashed", borderColor: "#0d9488",
                      marginBottom: 8,
                    }}
                  >
                    <Text style={{ fontSize: 18 }}>🗺️</Text>
                    <Text style={{ color: "#0d9488", fontSize: 14, fontWeight: "600" }}>{t("artistTrips.pinOnMap")}</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Controller
                control={control}
                name="studioName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("artistTrips.studioName")}
                    placeholder={t("artistTrips.studioNamePlaceholder")}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                  />
                )}
              />

              <Controller
                control={control}
                name="studioAddress"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("artistTrips.studioAddress")}
                    placeholder={t("artistTrips.studioAddressPlaceholder")}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                  />
                )}
              />

              {/* Notes */}
              <Controller
                control={control}
                name="notes"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={t("artistTrips.notes")}
                    placeholder={t("artistTrips.notesPlaceholder")}
                    multiline
                    numberOfLines={3}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    style={{ height: 80, textAlignVertical: "top" }}
                  />
                )}
              />

              {/* Public toggle */}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <View>
                  <Text style={{ color: "#EDE6DA", fontSize: 15 }}>{t("artistTrips.publicTrip")}</Text>
                  <Text style={{ color: "#8A8378", fontSize: 12 }}>{t("artistTrips.publicTripSubtitle")}</Text>
                </View>
                <TouchableOpacity accessibilityRole="switch"
                  accessibilityLabel={t("a11y.visibleToPublic")}
                  accessibilityState={{ checked: isPublic }}
                  onPress={() => setIsPublic((v) => !v)}
                  style={{
                    width: 48, height: 26, borderRadius: 13,
                    backgroundColor: isPublic ? "#C8402B" : "#34302B",
                    justifyContent: "center", paddingHorizontal: 2,
                  }}
                >
                  <View style={{
                    width: 22, height: 22, borderRadius: 11,
                    backgroundColor: "#EDE6DA",
                    alignSelf: isPublic ? "flex-end" : "flex-start",
                  }} />
                </TouchableOpacity>
              </View>

              <Button
                testID="trip-submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={isSubmitting}
                onPress={handleSubmit(handleCreateTrip)}
              >
                {isBannerUploading ? t("artistTrips.uploadingBanner") : t("artistTrips.submit")}
              </Button>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
        <LocationPickerModal
          visible={showLocationPicker}
          onClose={() => setShowLocationPicker(false)}
          onSelect={handleLocationPicked}
          destinationCity={watch("destinationCity")}
          destinationCountry={watch("destinationCountry")}
        />
      </Modal>
    </SafeAreaView>
  );
}
