/**
 * AUTH SERVICE TESTS
 *
 * Tests the auth service functions with mocked Firebase.
 * We never hit the real Firebase in unit tests — that's what the seed script is for.
 */

import { UserRole } from "../../src/types/models";

// ─── Mock Firebase Auth ────────────────────────────────────────────────────────

const mockUser = {
  uid: "test-uid-artist-1",
  email: "test@inkflow.test",
  displayName: "Test Artist",
};

const mockCreateUserWithEmailAndPassword = jest.fn();
const mockSignInWithEmailAndPassword = jest.fn();
const mockSignOut = jest.fn();
const mockSendPasswordResetEmail = jest.fn();
const mockUpdateProfile = jest.fn();
const mockOnAuthStateChanged = jest.fn();
const mockSetDoc = jest.fn();
const mockGetDoc = jest.fn();

jest.mock("@firebase/auth", () => ({
  createUserWithEmailAndPassword: (...args: any[]) => mockCreateUserWithEmailAndPassword(...args),
  signInWithEmailAndPassword: (...args: any[]) => mockSignInWithEmailAndPassword(...args),
  signOut: (...args: any[]) => mockSignOut(...args),
  sendPasswordResetEmail: (...args: any[]) => mockSendPasswordResetEmail(...args),
  updateProfile: (...args: any[]) => mockUpdateProfile(...args),
  onAuthStateChanged: (...args: any[]) => mockOnAuthStateChanged(...args),
}));

jest.mock("firebase/firestore", () => ({
  doc: jest.fn(() => ({ id: "test-uid" })),
  setDoc: (...args: any[]) => mockSetDoc(...args),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  serverTimestamp: jest.fn(() => ({ _type: "serverTimestamp" })),
  collection: jest.fn(),
}));

import {
  registerArtist,
  registerClient,
  signIn,
  signOut,
  resetPassword,
  fetchUserProfile,
} from "../../src/services/firebase/auth";

describe("registerArtist", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateUserWithEmailAndPassword.mockResolvedValue({ user: mockUser });
    mockUpdateProfile.mockResolvedValue(undefined);
    mockSetDoc.mockResolvedValue(undefined);
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => null });
  });

  it("creates a Firebase Auth user and Firestore profile", async () => {
    const profile = await registerArtist("test@inkflow.test", "password123", "Test Artist", "São Paulo", "Brazil");

    expect(mockCreateUserWithEmailAndPassword).toHaveBeenCalledWith(
      expect.anything(),
      "test@inkflow.test",
      "password123"
    );
    expect(mockUpdateProfile).toHaveBeenCalledWith(mockUser, { displayName: "Test Artist" });
    expect(mockSetDoc).toHaveBeenCalledTimes(1);
  });

  it("returns an ArtistProfile with the correct role", async () => {
    const profile = await registerArtist("test@inkflow.test", "password123", "Test Artist", "São Paulo", "Brazil");

    expect(profile.role).toBe(UserRole.ARTIST);
    expect(profile.email).toBe("test@inkflow.test");
    expect(profile.displayName).toBe("Test Artist");
    expect(profile.baseCity).toBe("São Paulo");
    expect(profile.baseCountry).toBe("Brazil");
  });

  it("initialises stats with zeros and no rating", async () => {
    const profile = await registerArtist("test@inkflow.test", "password123", "Test Artist", "SP", "Brazil");

    expect(profile.stats.totalAppointments).toBe(0);
    expect(profile.stats.completedAppointments).toBe(0);
    expect(profile.stats.averageRating).toBeNull();
    expect(profile.stats.reviewCount).toBe(0);
  });

  it("initialises gamification at level 1 with 0 XP", async () => {
    const profile = await registerArtist("test@inkflow.test", "password123", "Test Artist", "SP", "Brazil");

    expect(profile.gamification.level).toBe(1);
    expect(profile.gamification.currentXP).toBe(0);
    expect(profile.gamification.totalXP).toBe(0);
    expect(profile.gamification.badges).toHaveLength(0);
  });

  it("sets isAcceptingRequests to true by default", async () => {
    const profile = await registerArtist("test@inkflow.test", "password123", "Test Artist", "SP", "Brazil");
    expect(profile.isAcceptingRequests).toBe(true);
  });

  it("generates a slug from the display name", async () => {
    const profile = await registerArtist("test@inkflow.test", "password123", "Mario Santos", "SP", "Brazil");
    expect(profile.slug).toBe("mario_santos");
  });

  it("propagates Firebase auth errors", async () => {
    mockCreateUserWithEmailAndPassword.mockRejectedValue({
      code: "auth/too-many-requests",
      message: "Too many requests.",
    });

    await expect(
      registerArtist("test@inkflow.test", "password123", "Test", "SP", "Brazil")
    ).rejects.toMatchObject({ code: "auth/too-many-requests" });
  });
});

describe("registerClient", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateUserWithEmailAndPassword.mockResolvedValue({ user: mockUser });
    mockUpdateProfile.mockResolvedValue(undefined);
    mockSetDoc.mockResolvedValue(undefined);
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => null });
  });

  it("returns a ClientProfile with the correct role", async () => {
    const profile = await registerClient("client@inkflow.test", "password123", "Jamie Chen");

    expect(profile.role).toBe(UserRole.CLIENT);
    expect(profile.email).toBe("client@inkflow.test");
    expect(profile.displayName).toBe("Jamie Chen");
  });

  it("initialises with empty connected artists", async () => {
    const profile = await registerClient("client@inkflow.test", "password123", "Jamie Chen");
    expect(profile.connectedArtistIds).toEqual([]);
  });

  it("initialises loyalty points at 0", async () => {
    const profile = await registerClient("client@inkflow.test", "password123", "Jamie Chen");
    expect(profile.gamification.loyaltyPoints).toBe(0);
    expect(profile.gamification.level).toBe(1);
  });
});

describe("signIn", () => {
  beforeEach(() => jest.clearAllMocks());

  it("calls Firebase signInWithEmailAndPassword and returns user", async () => {
    mockSignInWithEmailAndPassword.mockResolvedValue({ user: mockUser });
    const user = await signIn("test@inkflow.test", "password123");

    expect(mockSignInWithEmailAndPassword).toHaveBeenCalledWith(
      expect.anything(),
      "test@inkflow.test",
      "password123"
    );
    expect(user).toBe(mockUser);
  });

  it("propagates invalid credential error", async () => {
    mockSignInWithEmailAndPassword.mockRejectedValue({ code: "auth/invalid-credential" });
    await expect(signIn("bad@test.com", "wrong")).rejects.toMatchObject({
      code: "auth/invalid-credential",
    });
  });
});

describe("signOut", () => {
  it("calls Firebase signOut", async () => {
    mockSignOut.mockResolvedValue(undefined);
    await signOut();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});

describe("resetPassword", () => {
  it("calls Firebase sendPasswordResetEmail with the correct address", async () => {
    mockSendPasswordResetEmail.mockResolvedValue(undefined);
    await resetPassword("forgot@inkflow.test");
    expect(mockSendPasswordResetEmail).toHaveBeenCalledWith(expect.anything(), "forgot@inkflow.test");
  });
});

describe("fetchUserProfile", () => {
  it("returns null when document does not exist", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    const profile = await fetchUserProfile("non-existent-uid", UserRole.ARTIST);
    expect(profile).toBeNull();
  });

  it("returns profile data when document exists", async () => {
    const mockData = { id: "uid-1", role: "artist", displayName: "Mario" };
    mockGetDoc.mockResolvedValue({ exists: () => true, data: () => mockData });
    const profile = await fetchUserProfile("uid-1", UserRole.ARTIST);
    // The email comes from Firebase Auth, never from the public profile doc
    expect(profile).toEqual({ ...mockData, email: "" });
  });
});
