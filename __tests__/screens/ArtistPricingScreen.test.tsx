/**
 * ARTIST PRICING SCREEN TESTS
 *
 * Covers rendering, input visibility, cross-field validation, and the
 * currency-picker modal.
 */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { UserRole, ArtistProfile } from "../../src/types/models";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockUpdateArtistProfile = jest.fn();

jest.mock("../../src/services/firebase/firestore", () => ({
  updateArtistProfile: (...args: any[]) => mockUpdateArtistProfile(...args),
}));

// react-native-safe-area-context: render children directly
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

// ─── Auth store mock ──────────────────────────────────────────────────────────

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

// Spy on useAuthStore so we can control what selectArtistProfile returns
jest.mock("../../src/stores/authStore", () => ({
  useAuthStore: jest.fn(),
  selectArtistProfile: jest.fn(),
}));

const mockUseAuthStore = require("../../src/stores/authStore").useAuthStore;
const mockSelectArtistProfile = require("../../src/stores/authStore").selectArtistProfile;

import ArtistPricingScreen from "../../app/(artist)/settings/pricing";

console.log('ArtistPricingScreen:', ArtistPricingScreen);
console.log('Type:', typeof ArtistPricingScreen);

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("ArtistPricingScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Mock the auth store
    mockUseAuthStore.mockImplementation((selector: any) => {
      const state = {
        user: MOCK_ARTIST,
        isAuthenticated: true,
        isLoading: false,
        isArtist: true,
        isClient: false,
        setUser: jest.fn(),
        setLoading: jest.fn(),
        clearUser: jest.fn(),
      };

      if (selector) {
        return selector(state);
      }
      return state;
    });

    mockSelectArtistProfile.mockReturnValue(MOCK_ARTIST);
  });

  it("renders without crashing", () => {
    const { toJSON } = render(<ArtistPricingScreen />);
    console.log('Mock state:', {
      user: MOCK_ARTIST,
      isArtist: true,
      isAuthenticated: true,
      isLoading: false
    });
    console.log('Rendered tree:', toJSON());
    expect(toJSON()).toBeTruthy();
  });

  it("renders the minimum price input", () => {
    render(<ArtistPricingScreen />);
    expect(screen.getByText("Minimum price")).toBeTruthy();
  });

  it("renders the maximum price input", () => {
    render(<ArtistPricingScreen />);
    expect(screen.getByText("Maximum price")).toBeTruthy();
  });

  it("populates inputs with the artist's stored prices", () => {
    render(<ArtistPricingScreen />);
    // The artist has priceRangeMin=150 and priceRangeMax=800
    expect(screen.getByDisplayValue("150")).toBeTruthy();
    expect(screen.getByDisplayValue("800")).toBeTruthy();
  });

  it("renders the currency section and shows the current currency label", () => {
    render(<ArtistPricingScreen />);
    expect(screen.getByText("Currency")).toBeTruthy();
    expect(screen.getByText("USD · US Dollar")).toBeTruthy();
  });

  it("renders the Save Pricing button", () => {
    render(<ArtistPricingScreen />);
    expect(screen.getByText("Save pricing")).toBeTruthy();
  });

  it("shows a validation error when max price is less than min price", async () => {
    render(<ArtistPricingScreen />);

    // Type a max value lower than the min
    const maxInput = screen.getByDisplayValue("800");
    fireEvent.changeText(maxInput, "50");

    fireEvent.press(screen.getByText("Save pricing"));

    await waitFor(() => {
      expect(screen.getByText("Max must be ≥ min")).toBeTruthy();
    });

    expect(mockUpdateArtistProfile).not.toHaveBeenCalled();
  });

  it("opens the currency picker modal when the currency row is pressed", () => {
    render(<ArtistPricingScreen />);

    // Modal should not show its title before interaction
    expect(screen.queryByText("Select currency")).toBeNull();

    fireEvent.press(screen.getByText("USD · US Dollar"));

    expect(screen.getByText("Select currency")).toBeTruthy();
  });

  it("closes the currency picker modal when Done is pressed", () => {
    render(<ArtistPricingScreen />);

    fireEvent.press(screen.getByText("USD · US Dollar"));
    expect(screen.getByText("Select currency")).toBeTruthy();

    fireEvent.press(screen.getByText("Done"));

    // The modal header text should no longer be visible
    expect(screen.queryByText("Select currency")).toBeNull();
  });

  it("changes the selected currency when a currency row is tapped", () => {
    render(<ArtistPricingScreen />);

    // Open the picker
    fireEvent.press(screen.getByText("USD · US Dollar"));

    // Select EUR
    fireEvent.press(screen.getByText("EUR · Euro"));

    // The picker closes and the new currency label should appear in the trigger
    expect(screen.getByText("EUR · Euro")).toBeTruthy();
    expect(screen.queryByText("Select currency")).toBeNull();
  });

  it("calls updateArtistProfile with correct data on valid submission", async () => {
    mockUpdateArtistProfile.mockResolvedValue(undefined);
    render(<ArtistPricingScreen />);

    fireEvent.press(screen.getByText("Save pricing"));

    await waitFor(() => {
      expect(mockUpdateArtistProfile).toHaveBeenCalledWith(
        "uid-1",
        expect.objectContaining({
          priceRangeMin: 150,
          priceRangeMax: 800,
          currency: "USD",
        })
      );
    });
  });
});
