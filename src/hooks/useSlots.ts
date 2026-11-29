import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getArtistSlots,
  createSlot,
  updateSlot,
  getArtistAppointmentRequests,
  updateAppointmentStatus,
  createAppointmentRequest,
} from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import {
  AvailabilitySlot,
  AppointmentRequest,
  AppointmentStatus,
  SlotStatus,
} from "@/types/models";

export function useArtistSlots(artistId: string | undefined, status?: SlotStatus) {
  return useQuery({
    queryKey: [...queryKeys.artistSlots(artistId ?? ""), status],
    queryFn: () => getArtistSlots(artistId!, status),
    enabled: !!artistId,
  });
}

export function useCreateSlot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slot: Omit<AvailabilitySlot, "id">) => createSlot(slot),
    onSuccess: async (_, slot) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.artistSlots(slot.artistId) });
    },
  });
}

export function useAppointmentRequests(artistId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.appointments(artistId ?? ""),
    queryFn: () => getArtistAppointmentRequests(artistId!),
    enabled: !!artistId,
  });
}

export function useConfirmAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      artistId,
      slotId,
    }: {
      requestId: string;
      artistId: string;
      slotId: string;
    }) =>
      Promise.all([
        updateAppointmentStatus(requestId, AppointmentStatus.CONFIRMED),
        updateSlot(slotId, { status: SlotStatus.BOOKED }),
      ]),
    onSuccess: (_, { artistId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments(artistId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.artistSlots(artistId) });
    },
  });
}

export function useRequestAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: Omit<AppointmentRequest, "id" | "createdAt" | "updatedAt">) =>
      createAppointmentRequest(request),
    onSuccess: (_, request) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.myAppointments(request.clientId) });
    },
  });
}
