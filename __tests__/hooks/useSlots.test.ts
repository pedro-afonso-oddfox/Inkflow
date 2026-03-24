/**
 * SLOTS HOOKS TESTS
 */

import { renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { SlotStatus, MessagingChannel, AppointmentStatus, TattooStyle } from "../../src/types/models";

// Mock the firestore service
const mockGetArtistSlots = jest.fn();
const mockRequestAppointment = jest.fn();

jest.mock("../../src/services/firebase/firestore", () => ({
  getArtistSlots: (...args: any[]) => mockGetArtistSlots(...args),
  createAppointmentRequest: (...args: any[]) => mockRequestAppointment(...args),
}));

import { useArtistSlots, useRequestAppointment } from "../../src/hooks/useSlots";

const MOCK_SLOT = {
  id: "slot-1",
  artistId: "artist-1",
  tripId: null,
  startTime: new Date("2025-06-01T10:00:00Z"),
  endTime: new Date("2025-06-01T18:00:00Z"),
  durationMinutes: 480,
  status: SlotStatus.AVAILABLE,
  location: { city: "São Paulo", country: "Brazil", studioName: null, coordinates: null, address: null, isVirtual: false },
  sessionType: "full_day" as const,
  depositRequired: null,
  notes: "",
  googleCalendarEventId: null,
};

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe("useArtistSlots", () => {
  beforeEach(() => jest.clearAllMocks());

  it("returns slots when query succeeds", async () => {
    mockGetArtistSlots.mockResolvedValue([MOCK_SLOT]);

    const { result } = renderHook(() => useArtistSlots("artist-1"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data![0].id).toBe("slot-1");
  });

  it("starts in loading state", () => {
    mockGetArtistSlots.mockReturnValue(new Promise(() => {})); // never resolves
    const { result } = renderHook(() => useArtistSlots("artist-1"), {
      wrapper: makeWrapper(),
    });
    expect(result.current.isLoading).toBe(true);
  });

  it("is disabled when artistId is empty", () => {
    const { result } = renderHook(() => useArtistSlots(""), {
      wrapper: makeWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mockGetArtistSlots).not.toHaveBeenCalled();
  });
});

describe("useRequestAppointment", () => {
  beforeEach(() => jest.clearAllMocks());

  it("calls requestAppointment with the correct payload", async () => {
    mockRequestAppointment.mockResolvedValue("new-appt-id");

    const { result } = renderHook(() => useRequestAppointment(), {
      wrapper: makeWrapper(),
    });

    const payload = {
      slotId: "slot-1",
      artistId: "artist-1",
      clientId: "client-1",
      clientName: "Alex Rivera",
      clientAvatarUrl: null,
      status: AppointmentStatus.REQUESTED,
      tattooDescription: "Geometric wolf on forearm",
      tattooStyle: TattooStyle.GEOMETRIC,
      referenceImageUrls: [],
      bodyPlacement: "Left forearm",
      estimatedSizeInches: 6,
      budget: 400,
      preferredChannel: MessagingChannel.IN_APP,
      clientNotes: "",
      artistNotes: "",
      depositPaid: false,
      depositAmount: null,
      confirmedAt: null,
      completedAt: null,
    };

    await waitFor(async () => {
      await result.current.mutateAsync(payload);
    });

    expect(mockRequestAppointment).toHaveBeenCalledWith(payload);
  });
});
