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
  Image,
  ActivityIndicator,
} from "react-native";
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

const tripSchema = z.object({
  title: z.string().min(2, "Give the trip a title"),
  destinationCity: z.string().min(2, "City is required"),
  destinationCountry: z.string().min(2, "Country is required"),
  startDate: z.date({ required_error: "Start date is required" })
    .min(startOfDay(new Date()), "Start date cannot be in the past"),
  endDate: z.date({ required_error: "End date is required" }),
  studioName: z.string().optional(),
  studioAddress: z.string().optional(),
  notes: z.string().optional(),
}).refine(
  (data) => !data.startDate || !data.endDate || data.endDate > data.startDate,
  { message: "End date must be after start date", path: ["endDate"] }
);
type TripForm = z.infer<typeof tripSchema>;

export default function TripsScreen() {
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
      Alert.alert("Trip added! ✈️", `Clients in ${data.destinationCity} will be able to discover you.`);
    } catch {
      setIsBannerUploading(false);
      Alert.alert("Error", "Could not create trip. Please try again.");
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
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }} edges={["bottom"]}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 }}>
        <View>
          <Text style={{ color: "#FAFAFA", fontSize: 22, fontWeight: "800" }}>My Trips</Text>
          <Text style={{ color: "#A3A3A3", fontSize: 13 }}>Travel & guest spot schedule</Text>
        </View>
        <Button variant="primary" size="sm" onPress={() => setShowModal(true)}>
          + New Trip
        </Button>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#9333ea" />}
        contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 32 }}
      >
        {trips?.length === 0 ? (
          <EmptyState
            emoji="✈️"
            title="No trips planned"
            subtitle="Planning a guest spot or travelling? Add a trip to let clients in that city know you're coming!"
            actionLabel="Add Trip"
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
        <View style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
          {/* Modal header */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1A1A1A" }}>
            <TouchableOpacity
              onPress={() => {
                if (!isSubmitting) {
                  setShowModal(false);
                  resetForm();
                }
              }}
            >
              <Text style={{ color: "#9333ea", fontSize: 16 }}>Cancel</Text>
            </TouchableOpacity>
            <Text style={{ color: "#FAFAFA", fontSize: 16, fontWeight: "700" }}>New Trip</Text>
            <View style={{ width: 60 }} />
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
            <ScrollView testID="trip-scroll-view" contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">

              {/* Banner image picker */}
              <TouchableOpacity
                onPress={handlePickBanner}
                style={{
                  height: 160,
                  backgroundColor: "#1A1A1A",
                  borderRadius: 14,
                  overflow: "hidden",
                  marginBottom: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: bannerUri ? 0 : 1.5,
                  borderStyle: "dashed",
                  borderColor: "#2E2E2E",
                }}
              >
                {bannerUri ? (
                  <Image source={{ uri: bannerUri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                ) : (
                  <View style={{ alignItems: "center", gap: 6 }}>
                    <Text style={{ fontSize: 32 }}>🖼️</Text>
                    <Text style={{ color: "#525252", fontSize: 13 }}>Tap to add a banner photo</Text>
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
                    label="Trip Title"
                    placeholder="São Paulo Guest Spot"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.title?.message}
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
                        label="City"
                        placeholder="São Paulo"
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        error={errors.destinationCity?.message}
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
                        label="Country"
                        placeholder="Brazil"
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        error={errors.destinationCountry?.message}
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
                        label="Start Date"
                        placeholder="Select date"
                        value={value}
                        onChange={onChange}
                        minimumDate={startOfDay(new Date())}
                        error={errors.startDate?.message}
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
                        label="End Date"
                        placeholder="Select date"
                        value={value}
                        onChange={onChange}
                        minimumDate={watchedStartDate ? addDays(watchedStartDate, 1) : startOfDay(new Date())}
                        error={errors.endDate?.message}
                      />
                    )}
                  />
                </View>
              </View>

              {/* Studio — map picker + manual fallback */}
              <View style={{ marginBottom: 8 }}>
                <Text style={{ color: "#A3A3A3", fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
                  Studio Location (optional)
                </Text>
                {pickedLocation ? (
                  <View style={{
                    backgroundColor: "#1A1A1A", borderRadius: 12,
                    borderWidth: 1, borderColor: "#0d9488",
                    padding: 12, marginBottom: 8,
                    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                  }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#FAFAFA", fontSize: 14, fontWeight: "600" }}>{pickedLocation.name}</Text>
                      <Text style={{ color: "#A3A3A3", fontSize: 12, marginTop: 2 }}>{pickedLocation.address}</Text>
                    </View>
                    <TouchableOpacity onPress={() => { setPickedLocation(null); setValue("studioName", ""); setValue("studioAddress", ""); }}>
                      <Text style={{ color: "#ef4444", fontSize: 13, marginLeft: 12 }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => setShowLocationPicker(true)}
                    style={{
                      flexDirection: "row", alignItems: "center", justifyContent: "center",
                      gap: 8, padding: 14, borderRadius: 12,
                      borderWidth: 1.5, borderStyle: "dashed", borderColor: "#0d9488",
                      marginBottom: 8,
                    }}
                  >
                    <Text style={{ fontSize: 18 }}>🗺️</Text>
                    <Text style={{ color: "#0d9488", fontSize: 14, fontWeight: "600" }}>Pin on Map</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Controller
                control={control}
                name="studioName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Studio Name (optional)"
                    placeholder="Black Rose Studio"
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
                    label="Studio Address (optional)"
                    placeholder="Rua Augusta 123, Consolação"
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
                    label="Notes (optional)"
                    placeholder="Anything clients should know about this trip..."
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
                  <Text style={{ color: "#FAFAFA", fontSize: 15 }}>Public Trip</Text>
                  <Text style={{ color: "#525252", fontSize: 12 }}>Visible on your profile and the map</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsPublic((v) => !v)}
                  style={{
                    width: 48, height: 26, borderRadius: 13,
                    backgroundColor: isPublic ? "#9333ea" : "#2E2E2E",
                    justifyContent: "center", paddingHorizontal: 2,
                  }}
                >
                  <View style={{
                    width: 22, height: 22, borderRadius: 11,
                    backgroundColor: "#FAFAFA",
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
                {isBannerUploading ? "Uploading banner…" : "Add Trip ✈️"}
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
