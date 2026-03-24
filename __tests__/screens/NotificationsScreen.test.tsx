/**
 * ARTIST NOTIFICATIONS SCREEN TESTS
 *
 * Covers rendering of all 6 toggle rows and state changes when a switch
 * is toggled.
 */

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { UserRole, ArtistProfile } from "../../src/types/models";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockUpdateArtistProfile = jest.fn();

jest.mock("../../src/services/firebase/firestore", () => ({
  updateArtistProfile: (...args: any[]) => mockUpdateArtistProfile(...args),
}));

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

jest.mock("../../src/stores/authStore", () => {
  const mockSetUser = jest.fn();
  const state = { user: MOCK_ARTIST, isAuthenticated: true, isLoading: false, isArtist: true, isClient: false, setUser: mockSetUser, clearUser: jest.fn(), setLoading: jest.fn() };
  const store = (selector?: (s: any) => any) => selector ? selector(state) : state;
  store.getState = () => state;
  store.setState = jest.fn();
  store.subscribe = jest.fn();
  return {
    useAuthStore: store,
    selectArtistProfile: (s: any) => (s.user?.role === "artist" ? s.user : null),
  };
});

import ArtistNotificationsScreen from "../../app/(artist)/settings/notifications";

// ─── Expected toggle rows ─────────────────────────────────────────────────────

const EXPECTED_LABELS = [
  "New Booking Request",
  "Booking Confirmed",
  "New Message",
  "Session Reminder",
  "Trip Engagement",
  "InkFlow Updates",
];

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("ArtistNotificationsScreen", () => {
  beforeEach(() => jest.clearAllMocks());

  it("renders without crashing", () => {
    render(<ArtistNotificationsScreen />);
    expect(screen.getByText("Notifications")).toBeTruthy();
  });

  it("renders all 6 toggle row labels", () => {
    render(<ArtistNotificationsScreen />);
    for (const label of EXPECTED_LABELS) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it("renders exactly 6 Switch components", () => {
    render(<ArtistNotificationsScreen />);
    // getAllByRole returns all elements with role="switch" (React Native Switch)
    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(6);
  });

  it("renders the Save Preferences button", () => {
    render(<ArtistNotificationsScreen />);
    expect(screen.getByText("Save Preferences")).toBeTruthy();
  });

  it("newBookingRequest toggle starts enabled by default", () => {
    render(<ArtistNotificationsScreen />);
    // The first switch corresponds to newBookingRequest (default: true)
    const switches = screen.getAllByRole("switch");
    expect(switches[0].props.value).toBe(true);
  });

  it("tripLikes toggle starts disabled by default", () => {
    render(<ArtistNotificationsScreen />);
    // tripLikes is index 4 in ROWS (default: false)
    const switches = screen.getAllByRole("switch");
    expect(switches[4].props.value).toBe(false);
  });

  it("marketingUpdates toggle starts disabled by default", () => {
    render(<ArtistNotificationsScreen />);
    // marketingUpdates is index 5 in ROWS (default: false)
    const switches = screen.getAllByRole("switch");
    expect(switches[5].props.value).toBe(false);
  });

  it("toggling a switch flips its value", () => {
    render(<ArtistNotificationsScreen />);
    const switches = screen.getAllByRole("switch");

    // newBookingRequest starts true; fire onValueChange to toggle it
    const firstSwitch = switches[0];
    expect(firstSwitch.props.value).toBe(true);

    fireEvent(firstSwitch, "valueChange");

    const updatedSwitches = screen.getAllByRole("switch");
    expect(updatedSwitches[0].props.value).toBe(false);
  });

  it("toggling a disabled switch turns it on", () => {
    render(<ArtistNotificationsScreen />);
    const switches = screen.getAllByRole("switch");

    // marketingUpdates (index 5) starts false
    const marketingSwitch = switches[5];
    expect(marketingSwitch.props.value).toBe(false);

    fireEvent(marketingSwitch, "valueChange");

    const updatedSwitches = screen.getAllByRole("switch");
    expect(updatedSwitches[5].props.value).toBe(true);
  });

  it("toggling one switch does not affect the others", () => {
    render(<ArtistNotificationsScreen />);
    const switches = screen.getAllByRole("switch");

    const initialValues = switches.map((s) => s.props.value);

    // Toggle index 2 (newMessage)
    fireEvent(switches[2], "valueChange");

    const updatedSwitches = screen.getAllByRole("switch");
    updatedSwitches.forEach((s, i) => {
      if (i === 2) {
        expect(s.props.value).toBe(!initialValues[2]);
      } else {
        expect(s.props.value).toBe(initialValues[i]);
      }
    });
  });
});
