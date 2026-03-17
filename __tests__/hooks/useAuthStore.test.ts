/**
 * AUTH STORE TESTS
 *
 * Tests the Zustand auth store — the single source of truth for the logged-in user.
 */

import { act } from "@testing-library/react-native";
import { useAuthStore } from "../../src/stores/authStore";
import { UserRole, ArtistProfile } from "../../src/types/models";

const MOCK_ARTIST: ArtistProfile = {
  id: "uid-1",
  email: "mario@inkflow.test",
  displayName: "Mario Santos",
  avatarUrl: null,
  role: UserRole.ARTIST,
  createdAt: new Date(),
  updatedAt: new Date(),
  fcmTokens: [],
  timezone: "America/Sao_Paulo",
  bio: "Blackwork specialist",
  styles: [],
  priceRangeMin: 150,
  priceRangeMax: 800,
  currency: "USD",
  instagramHandle: "mario.ink",
  tiktokHandle: null,
  websiteUrl: null,
  baseCity: "São Paulo",
  baseCountry: "Brazil",
  baseCoordinates: null,
  isAcceptingRequests: true,
  portfolioImageUrls: [],
  coverImageUrl: null,
  googleCalendarId: null,
  integrations: {
    whatsapp: { connected: false, phoneNumber: null, accessToken: null },
    instagram: { connected: false, userId: null, accessToken: null, pageId: null },
    tiktok: { connected: false, userId: null, accessToken: null },
    googleCalendar: { connected: false, calendarId: null, refreshToken: null },
    googleChat: { connected: false, spaceId: null, webhookUrl: null },
    email: { connected: false, address: null, smtpConfigured: false },
  },
  gamification: {
    level: 1, currentXP: 0, totalXP: 0, xpToNextLevel: 500,
    badges: [],
    streaks: { postingStreak: 0, longestPostingStreak: 0, bookingStreak: 0, lastPostDate: null, lastBookingDate: null },
    leaderboardRank: null,
  },
  stats: {
    totalAppointments: 0, completedAppointments: 0, cancelledAppointments: 0,
    averageRating: null, reviewCount: 0, repeatClientPercentage: 0,
    totalEarnings: 0, profileViewCount: 0,
  },
  isVerified: true,
  slug: "mario_santos",
};

describe("useAuthStore", () => {
  beforeEach(() => {
    // Reset store to initial state before each test
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: true });
  });

  it("starts with no user and isLoading true", () => {
    const { user, isAuthenticated, isLoading } = useAuthStore.getState();
    expect(user).toBeNull();
    expect(isAuthenticated).toBe(false);
    expect(isLoading).toBe(true);
  });

  it("setUser sets the user and marks authenticated", () => {
    act(() => {
      useAuthStore.getState().setUser(MOCK_ARTIST);
    });

    const { user, isAuthenticated, isLoading } = useAuthStore.getState();
    expect(user).toEqual(MOCK_ARTIST);
    expect(isAuthenticated).toBe(true);
    expect(isLoading).toBe(false);
  });

  it("clearUser removes user and marks unauthenticated", () => {
    act(() => {
      useAuthStore.getState().setUser(MOCK_ARTIST);
      useAuthStore.getState().clearUser();
    });

    const { user, isAuthenticated } = useAuthStore.getState();
    expect(user).toBeNull();
    expect(isAuthenticated).toBe(false);
  });

  it("setLoading updates the loading flag", () => {
    act(() => {
      useAuthStore.getState().setLoading(false);
    });
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  it("user role is accessible through the store", () => {
    act(() => {
      useAuthStore.getState().setUser(MOCK_ARTIST);
    });
    expect(useAuthStore.getState().user?.role).toBe(UserRole.ARTIST);
  });
});
