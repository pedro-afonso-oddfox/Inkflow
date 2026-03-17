/**
 * FIRESTORE SERVICE TESTS
 *
 * Tests the Firestore helpers with mocked Firebase SDK.
 */

import { AppointmentStatus, SlotStatus, TattooStyle, MessagingChannel } from "../../src/types/models";

// ─── Firestore mocks ───────────────────────────────────────────────────────────

const mockGetDoc = jest.fn();
const mockGetDocs = jest.fn();
const mockSetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockAddDoc = jest.fn();
const mockOnSnapshot = jest.fn();
const mockQuery = jest.fn((...args) => ({ _query: args }));
const mockWhere = jest.fn((...args) => ({ _where: args }));
const mockOrderBy = jest.fn((...args) => ({ _orderBy: args }));
const mockLimit = jest.fn((n) => ({ _limit: n }));
const mockDoc = jest.fn((db, col, id) => ({ _col: col, _id: id }));
const mockCollection = jest.fn((db, col) => ({ _col: col }));

const mockTimestamp = {
  toDate: () => new Date("2025-01-01T10:00:00Z"),
};

jest.mock("firebase/firestore", () => ({
  doc: (...args: any[]) => mockDoc(...args),
  collection: (...args: any[]) => mockCollection(...args),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  getDocs: (...args: any[]) => mockGetDocs(...args),
  setDoc: (...args: any[]) => mockSetDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  query: (...args: any[]) => mockQuery(...args),
  where: (...args: any[]) => mockWhere(...args),
  orderBy: (...args: any[]) => mockOrderBy(...args),
  limit: (n: any) => mockLimit(n),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  serverTimestamp: jest.fn(() => ({ _type: "serverTimestamp" })),
  Timestamp: {
    fromDate: (d: Date) => ({ toDate: () => d, _type: "timestamp" }),
    now: () => ({ toDate: () => new Date(), _type: "timestamp" }),
    prototype: {},
  },
}));

import {
  getArtistProfile,
  updateArtistProfile,
  getArtistSlots,
  createSlot,
  updateSlotStatus,
  getClientAppointments,
  getArtistAppointments,
  updateAppointmentStatus,
  createReview,
  getArtistReviews,
  hasClientReviewedAppointment,
} from "../../src/services/firebase/firestore";

// ─── Artist profile tests ─────────────────────────────────────────────────────

describe("getArtistProfile", () => {
  it("returns null when the artist document does not exist", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    const profile = await getArtistProfile("non-existent");
    expect(profile).toBeNull();
  });

  it("returns profile data with timestamps converted to Dates", async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      id: "artist-1",
      data: () => ({
        displayName: "Mario Santos",
        createdAt: mockTimestamp,
        updatedAt: mockTimestamp,
        role: "artist",
      }),
    });

    const profile = await getArtistProfile("artist-1");
    expect(profile).not.toBeNull();
    expect(profile!.displayName).toBe("Mario Santos");
    expect(profile!.createdAt).toBeInstanceOf(Date);
  });
});

describe("updateArtistProfile", () => {
  it("calls Firestore updateDoc with the correct data", async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateArtistProfile("artist-1", { bio: "Updated bio", isAcceptingRequests: false });

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const callArgs = mockUpdateDoc.mock.calls[0];
    expect(callArgs[1]).toMatchObject({ bio: "Updated bio", isAcceptingRequests: false });
  });
});

// ─── Slot tests ───────────────────────────────────────────────────────────────

describe("getArtistSlots", () => {
  it("returns an empty array when there are no slots", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    const slots = await getArtistSlots("artist-1");
    expect(slots).toEqual([]);
  });

  it("returns mapped slot objects", async () => {
    const slotData = {
      artistId: "artist-1",
      status: SlotStatus.AVAILABLE,
      startTime: mockTimestamp,
      endTime: mockTimestamp,
      location: { city: "São Paulo", country: "Brazil", studioName: null, coordinates: null, address: null, isVirtual: false },
      sessionType: "full_day",
      depositRequired: null,
      notes: "",
      googleCalendarEventId: null,
      tripId: null,
      durationMinutes: 480,
    };
    mockGetDocs.mockResolvedValue({
      docs: [{ id: "slot-1", data: () => slotData }],
    });

    const slots = await getArtistSlots("artist-1");
    expect(slots).toHaveLength(1);
    expect(slots[0].id).toBe("slot-1");
    expect(slots[0].status).toBe(SlotStatus.AVAILABLE);
    expect(slots[0].startTime).toBeInstanceOf(Date);
  });
});

describe("createSlot", () => {
  it("calls addDoc and returns a slot with an id", async () => {
    mockAddDoc.mockResolvedValue({ id: "new-slot-id" });

    const newSlot = await createSlot({
      artistId: "artist-1",
      tripId: null,
      startTime: new Date("2025-06-01T10:00:00Z"),
      endTime: new Date("2025-06-01T18:00:00Z"),
      durationMinutes: 480,
      status: SlotStatus.AVAILABLE,
      location: { city: "São Paulo", country: "Brazil", studioName: null, coordinates: null, address: null, isVirtual: false },
      sessionType: "full_day",
      depositRequired: null,
      notes: "",
      googleCalendarEventId: null,
    });

    expect(mockAddDoc).toHaveBeenCalledTimes(1);
    expect(newSlot.id).toBe("new-slot-id");
  });
});

describe("updateSlotStatus", () => {
  it("calls updateDoc with the new status", async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateSlotStatus("slot-1", SlotStatus.BOOKED);
    expect(mockUpdateDoc).toHaveBeenCalledWith(expect.anything(), { status: SlotStatus.BOOKED });
  });
});

// ─── Appointment tests ────────────────────────────────────────────────────────

const MOCK_APPOINTMENT = {
  slotId: "slot-1",
  artistId: "artist-1",
  clientId: "client-1",
  clientName: "Alex Rivera",
  clientAvatarUrl: null,
  status: AppointmentStatus.REQUESTED,
  tattooDescription: "Geometric wolf",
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
  createdAt: mockTimestamp,
  updatedAt: mockTimestamp,
};

describe("getClientAppointments", () => {
  it("returns an empty array when client has no appointments", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    const appointments = await getClientAppointments("client-1");
    expect(appointments).toEqual([]);
  });

  it("returns appointments with normalised dates", async () => {
    mockGetDocs.mockResolvedValue({
      docs: [{ id: "appt-1", data: () => MOCK_APPOINTMENT }],
    });
    const appointments = await getClientAppointments("client-1");
    expect(appointments).toHaveLength(1);
    expect(appointments[0].id).toBe("appt-1");
    expect(appointments[0].createdAt).toBeInstanceOf(Date);
  });
});

describe("getArtistAppointments", () => {
  it("returns appointments for the given artist", async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        { id: "appt-1", data: () => MOCK_APPOINTMENT },
        { id: "appt-2", data: () => ({ ...MOCK_APPOINTMENT, status: AppointmentStatus.CONFIRMED }) },
      ],
    });
    const appointments = await getArtistAppointments("artist-1");
    expect(appointments).toHaveLength(2);
  });
});

describe("updateAppointmentStatus", () => {
  it("calls updateDoc with the new status and updatedAt", async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateAppointmentStatus("appt-1", AppointmentStatus.CONFIRMED);

    const callArgs = mockUpdateDoc.mock.calls[0][1];
    expect(callArgs.status).toBe(AppointmentStatus.CONFIRMED);
    expect(callArgs.updatedAt).toBeDefined();
  });

  it("sets confirmedAt when status becomes CONFIRMED", async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateAppointmentStatus("appt-1", AppointmentStatus.CONFIRMED);

    const callArgs = mockUpdateDoc.mock.calls[0][1];
    expect(callArgs.confirmedAt).toBeDefined();
  });

  it("sets completedAt when status becomes COMPLETED", async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateAppointmentStatus("appt-1", AppointmentStatus.COMPLETED);

    const callArgs = mockUpdateDoc.mock.calls[0][1];
    expect(callArgs.completedAt).toBeDefined();
  });
});

// ─── Review tests ─────────────────────────────────────────────────────────────

describe("createReview", () => {
  it("writes the review to Firestore and updates artist stats", async () => {
    mockAddDoc.mockResolvedValue({ id: "review-1" });
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ stats: { averageRating: 4.8, reviewCount: 10 } }),
    });
    mockUpdateDoc.mockResolvedValue(undefined);

    await createReview({
      artistId: "artist-1",
      clientId: "client-1",
      clientName: "Alex Rivera",
      clientAvatarUrl: null,
      appointmentId: "appt-1",
      rating: 5,
      comment: "Amazing work!",
      tattooStyle: TattooStyle.GEOMETRIC,
      bodyPlacement: "Left forearm",
      isPublic: true,
      createdAt: new Date(),
    });

    expect(mockAddDoc).toHaveBeenCalledTimes(1);
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);

    const updateCall = mockUpdateDoc.mock.calls[0][1];
    expect(updateCall["stats.reviewCount"]).toBe(11);
    expect(typeof updateCall["stats.averageRating"]).toBe("number");
  });
});

describe("getArtistReviews", () => {
  it("returns an empty array when artist has no reviews", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    const reviews = await getArtistReviews("artist-1");
    expect(reviews).toEqual([]);
  });

  it("returns only public reviews", async () => {
    // Firestore query filters are applied server-side; we verify the query is built correctly
    await getArtistReviews("artist-1");
    expect(mockWhere).toHaveBeenCalledWith("isPublic", "==", true);
  });
});

describe("hasClientReviewedAppointment", () => {
  it("returns false when no matching review exists", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    const result = await hasClientReviewedAppointment("client-1", "appt-1");
    expect(result).toBe(false);
  });

  it("returns true when a matching review exists", async () => {
    mockGetDocs.mockResolvedValue({ docs: [{ id: "review-1" }] });
    const result = await hasClientReviewedAppointment("client-1", "appt-1");
    expect(result).toBe(true);
  });
});
