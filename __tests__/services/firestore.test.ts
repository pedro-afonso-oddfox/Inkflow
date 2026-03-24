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
  seconds: 1735725600,
  nanoseconds: 0,
  toDate: () => new Date("2025-01-01T10:00:00Z"),
};

jest.mock("firebase/firestore", () => ({
  doc: (db: any, col: any, id?: any) => mockDoc(db, col, id),
  collection: (db: any, col: any) => mockCollection(db, col),
  getDoc: (ref: any) => mockGetDoc(ref),
  getDocs: (q: any) => mockGetDocs(q),
  setDoc: (ref: any, data: any) => mockSetDoc(ref, data),
  updateDoc: (ref: any, data: any) => mockUpdateDoc(ref, data),
  deleteDoc: (ref: any) => mockDeleteDoc(ref),
  addDoc: (col: any, data: any) => mockAddDoc(col, data),
  query: (...args: any[]) => mockQuery(...args),
  where: (...args: any[]) => mockWhere(...args),
  orderBy: (...args: any[]) => mockOrderBy(...args),
  limit: (n: any) => mockLimit(n),
  startAfter: jest.fn((...args: any[]) => ({ _startAfter: args })),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  serverTimestamp: jest.fn(() => ({ _type: "serverTimestamp" })),
  increment: jest.fn((n: number) => ({ _type: "increment", amount: n })),
  runTransaction: jest.fn(async (_db: any, fn: any) => {
    const tx = {
      get: (...args: any[]) => mockGetDoc(...args),
      set: (...args: any[]) => mockSetDoc(...args),
      update: (...args: any[]) => mockUpdateDoc(...args),
    };
    return fn(tx);
  }),
  Timestamp: {
    fromDate: (d: Date) => ({ seconds: Math.floor(d.getTime() / 1000), nanoseconds: 0, toDate: () => d }),
    now: () => ({ seconds: 1735725600, nanoseconds: 0, toDate: () => new Date() }),
    prototype: {},
  },
}));

import {
  getArtistProfile,
  updateArtistProfile,
  getArtistSlots,
  createSlot,
  updateSlot,
  getClientAppointments,
  getArtistAppointmentRequests,
  updateAppointmentStatus,
  createReview,
  getArtistReviews,
  hasClientReviewedAppointment,
  getLeaderboard,
  hasLikedPost,
  likePost,
  unlikePost,
} from "../../src/services/firebase/firestore";

beforeEach(() => {
  jest.clearAllMocks();
});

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

    const newSlotId = await createSlot({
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
    expect(newSlotId).toBe("new-slot-id");
  });
});

describe("updateSlot", () => {
  it("calls updateDoc with the new status", async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateSlot("slot-1", { status: SlotStatus.BOOKED });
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

describe("getArtistAppointmentRequests", () => {
  it("returns appointments for the given artist", async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        { id: "appt-1", data: () => MOCK_APPOINTMENT },
        { id: "appt-2", data: () => ({ ...MOCK_APPOINTMENT, status: AppointmentStatus.CONFIRMED }) },
      ],
    });
    const appointments = await getArtistAppointmentRequests("artist-1");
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
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ stats: { averageRating: 4.8, reviewCount: 10 } }),
    });
    mockSetDoc.mockResolvedValue(undefined);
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
    });

    // createReview uses runTransaction with tx.set (review) and tx.update (artist stats)
    expect(mockSetDoc).toHaveBeenCalledTimes(1);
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
    mockGetDocs.mockResolvedValue({ docs: [], empty: true });
    const result = await hasClientReviewedAppointment("client-1", "appt-1");
    expect(result).toBe(false);
  });

  it("returns true when a matching review exists", async () => {
    mockGetDocs.mockResolvedValue({ docs: [{ id: "review-1" }], empty: false });
    const result = await hasClientReviewedAppointment("client-1", "appt-1");
    expect(result).toBe(true);
  });
});

// ─── Leaderboard tests ────────────────────────────────────────────────────────

describe("getLeaderboard", () => {
  it("returns an empty array when no artists exist", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    const entries = await getLeaderboard();
    expect(entries).toEqual([]);
  });

  it("maps artist documents to LeaderboardEntry shape", async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: "artist-1",
          data: () => ({
            displayName: "Alex Reyes",
            avatarUrl: null,
            gamification: { level: 3, totalXP: 1200, badges: [{ id: "b1" }, { id: "b2" }] },
          }),
        },
      ],
    });

    const entries = await getLeaderboard();

    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      id: "artist-1",
      displayName: "Alex Reyes",
      avatarUrl: null,
      level: 3,
      totalXP: 1200,
      badgeCount: 2,
    });
  });

  it("queries users collection filtered by role=artist", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    await getLeaderboard();
    expect(mockWhere).toHaveBeenCalledWith("role", "==", "artist");
  });

  it("orders by gamification.totalXP descending", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    await getLeaderboard();
    expect(mockOrderBy).toHaveBeenCalledWith("gamification.totalXP", "desc");
  });

  it("limits to topN results", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });
    await getLeaderboard(5);
    expect(mockLimit).toHaveBeenCalledWith(5);
  });
});

// ─── Portfolio Likes tests ─────────────────────────────────────────────────────

describe("hasLikedPost", () => {
  it("returns true when the like document exists", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => true });
    const result = await hasLikedPost("post-1", "user-1");
    expect(result).toBe(true);
    expect(mockDoc).toHaveBeenCalledWith(expect.anything(), "portfolioLikes", "post-1__user-1");
  });

  it("returns false when the like document does not exist", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    const result = await hasLikedPost("post-1", "user-1");
    expect(result).toBe(false);
  });
});

describe("likePost", () => {
  it("sets the like doc and increments likeCount when not yet liked", async () => {
    // Transaction mock: first get returns not-existing, then set + update
    const txGet = jest.fn().mockResolvedValue({ exists: () => false });
    const txSet = jest.fn().mockResolvedValue(undefined);
    const txUpdate = jest.fn().mockResolvedValue(undefined);

    const { runTransaction } = require("firebase/firestore");
    (runTransaction as jest.Mock).mockImplementationOnce(async (_db: any, fn: any) => {
      return fn({ get: txGet, set: txSet, update: txUpdate, delete: jest.fn() });
    });

    await likePost("post-1", "user-1");

    expect(txGet).toHaveBeenCalledTimes(1);
    expect(txSet).toHaveBeenCalledTimes(1);
    expect(txUpdate).toHaveBeenCalledTimes(1);
    const updateArg = txUpdate.mock.calls[0][1];
    expect(updateArg.likeCount._type).toBe("increment");
    expect(updateArg.likeCount.amount).toBe(1);
  });

  it("is idempotent — does nothing when the post is already liked", async () => {
    const txGet = jest.fn().mockResolvedValue({ exists: () => true });
    const txSet = jest.fn();
    const txUpdate = jest.fn();

    const { runTransaction } = require("firebase/firestore");
    (runTransaction as jest.Mock).mockImplementationOnce(async (_db: any, fn: any) => {
      return fn({ get: txGet, set: txSet, update: txUpdate, delete: jest.fn() });
    });

    await likePost("post-1", "user-1");

    expect(txSet).not.toHaveBeenCalled();
    expect(txUpdate).not.toHaveBeenCalled();
  });
});

describe("unlikePost", () => {
  it("deletes the like doc and decrements likeCount when liked", async () => {
    const txGet = jest.fn().mockResolvedValue({ exists: () => true });
    const txDelete = jest.fn().mockResolvedValue(undefined);
    const txUpdate = jest.fn().mockResolvedValue(undefined);

    const { runTransaction } = require("firebase/firestore");
    (runTransaction as jest.Mock).mockImplementationOnce(async (_db: any, fn: any) => {
      return fn({ get: txGet, set: jest.fn(), update: txUpdate, delete: txDelete });
    });

    await unlikePost("post-1", "user-1");

    expect(txDelete).toHaveBeenCalledTimes(1);
    expect(txUpdate).toHaveBeenCalledTimes(1);
    const updateArg = txUpdate.mock.calls[0][1];
    expect(updateArg.likeCount._type).toBe("increment");
    expect(updateArg.likeCount.amount).toBe(-1);
  });

  it("is idempotent — does nothing when not liked", async () => {
    const txGet = jest.fn().mockResolvedValue({ exists: () => false });
    const txDelete = jest.fn();
    const txUpdate = jest.fn();

    const { runTransaction } = require("firebase/firestore");
    (runTransaction as jest.Mock).mockImplementationOnce(async (_db: any, fn: any) => {
      return fn({ get: txGet, set: jest.fn(), update: txUpdate, delete: txDelete });
    });

    await unlikePost("post-1", "user-1");

    expect(txDelete).not.toHaveBeenCalled();
    expect(txUpdate).not.toHaveBeenCalled();
  });

  it("uses the correct composite document ID", async () => {
    const txGet = jest.fn().mockResolvedValue({ exists: () => false });
    const { runTransaction } = require("firebase/firestore");
    (runTransaction as jest.Mock).mockImplementationOnce(async (_db: any, fn: any) => {
      return fn({ get: txGet, set: jest.fn(), update: jest.fn(), delete: jest.fn() });
    });

    await unlikePost("post-abc", "user-xyz");

    expect(mockDoc).toHaveBeenCalledWith(expect.anything(), "portfolioLikes", "post-abc__user-xyz");
  });
});
