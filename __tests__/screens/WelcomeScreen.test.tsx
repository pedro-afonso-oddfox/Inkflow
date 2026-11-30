/**
 * WelcomeScreen TESTS
 *
 * Covers:
 * - Core UI elements render
 * - All CTA buttons present with correct accessibility roles
 * - Skip and "Just browsing" navigation
 * - Pagination dot container announces step to screen readers
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";

// ─── Navigation mock ──────────────────────────────────────────────────────────

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock("expo-router", () => ({
  router: { push: (...a: any[]) => mockPush(...a), replace: (...a: any[]) => mockReplace(...a), back: jest.fn() },
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => ({}),
  usePathname: () => "/",
  Link: "Link",
  Stack: "Stack",
  Tabs: "Tabs",
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: any) => {
    const React = require("react");
    return React.createElement("SafeAreaView", {}, children);
  },
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// The stencil animation is decorative; the global Animated mock has no interpolate().
jest.mock("@components/ui/StencilTransfer", () => ({ StencilTransfer: () => null }));

import WelcomeScreen from "../../app/(auth)/welcome";

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── Render ───────────────────────────────────────────────────────────────────

describe("WelcomeScreen — render", () => {
  it("renders without crashing", () => {
    expect(() => render(<WelcomeScreen />)).not.toThrow();
  });

  it("renders the onboarding carousel", () => {
    const { getByTestId } = render(<WelcomeScreen />);
    expect(getByTestId("onboarding-carousel")).toBeTruthy();
  });

  it("renders first slide title", () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText(/Your Tattoo Studio/i)).toBeTruthy();
  });

  it("renders the skip button", () => {
    const { getByTestId } = render(<WelcomeScreen />);
    expect(getByTestId("skip-button")).toBeTruthy();
  });
});

// ─── CTA buttons ─────────────────────────────────────────────────────────────

describe("WelcomeScreen — CTA buttons", () => {
  it("renders the artist CTA button", () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText("I'm a Tattoo Artist")).toBeTruthy();
  });

  it("renders the client CTA button", () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText("I'm Looking for an Artist")).toBeTruthy();
  });

  it("renders the 'Already have an account' link", () => {
    const { getByTestId } = render(<WelcomeScreen />);
    expect(getByTestId("login-link")).toBeTruthy();
  });

  it("renders the 'Just browsing' link", () => {
    const { getByText } = render(<WelcomeScreen />);
    expect(getByText(/Just browsing/i)).toBeTruthy();
  });
});

// ─── Navigation ───────────────────────────────────────────────────────────────

describe("WelcomeScreen — navigation", () => {
  it("pressing 'I'm a Tattoo Artist' routes to artist login", () => {
    const { getByText } = render(<WelcomeScreen />);
    fireEvent.press(getByText("I'm a Tattoo Artist"));
    expect(mockPush).toHaveBeenCalledWith("/(auth)/login?role=artist");
  });

  it("pressing 'I'm Looking for an Artist' routes to client login", () => {
    const { getByText } = render(<WelcomeScreen />);
    fireEvent.press(getByText("I'm Looking for an Artist"));
    expect(mockPush).toHaveBeenCalledWith("/(auth)/login?role=client");
  });

  it("pressing 'Already have an account' routes to login", () => {
    const { getByTestId } = render(<WelcomeScreen />);
    fireEvent.press(getByTestId("login-link"));
    expect(mockPush).toHaveBeenCalledWith("/(auth)/login");
  });

  it("pressing skip replaces to explore", () => {
    const { getByTestId } = render(<WelcomeScreen />);
    fireEvent.press(getByTestId("skip-button"));
    expect(mockReplace).toHaveBeenCalledWith("/(public)/explore");
  });

  it("pressing 'Just browsing' replaces to explore", () => {
    const { getByText } = render(<WelcomeScreen />);
    fireEvent.press(getByText(/Just browsing/i));
    expect(mockReplace).toHaveBeenCalledWith("/(public)/explore");
  });
});

// ─── Accessibility ────────────────────────────────────────────────────────────

describe("WelcomeScreen — accessibility", () => {
  it("skip button has accessibilityRole='button'", () => {
    const { getByTestId } = render(<WelcomeScreen />);
    expect(getByTestId("skip-button").props.accessibilityRole).toBe("button");
  });

  it("artist CTA button has accessibilityRole='button'", () => {
    const { getByLabelText } = render(<WelcomeScreen />);
    const btn = getByLabelText(/I'm a Tattoo Artist/i);
    expect(btn.props.accessibilityRole).toBe("button");
  });

  it("login link has accessibilityRole='link'", () => {
    const { getByTestId } = render(<WelcomeScreen />);
    expect(getByTestId("login-link").props.accessibilityRole).toBe("link");
  });

  it("pagination dot container has accessibilityRole='progressbar'", () => {
    const { getByLabelText } = render(<WelcomeScreen />);
    // The dot container is labelled with step info
    const dots = getByLabelText(/Step 1 of 3/i);
    expect(dots.props.accessibilityRole).toBe("progressbar");
  });
});
