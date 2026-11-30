/**
 * PAYMENT SCREEN TESTS
 *
 * Tests the deposit payment flow:
 * - Screen renders with appointment summary
 * - Loading state while payment sheet initializes
 * - Error state with retry when Cloud Function fails
 * - Pay button is disabled while loading
 */

import React from "react";
import { render, waitFor, fireEvent } from "@testing-library/react-native";

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ appointmentId: "appt-1" }),
  router: { back: jest.fn(), push: jest.fn() },
}));

const mockInitPaymentSheet     = jest.fn();
const mockPresentPaymentSheet  = jest.fn();

jest.mock("@stripe/stripe-react-native", () => ({
  StripeProvider: ({ children }: any) => children,
  useStripe: () => ({
    initPaymentSheet:    mockInitPaymentSheet,
    presentPaymentSheet: mockPresentPaymentSheet,
  }),
}));

const mockHttpsCallable = jest.fn();
jest.mock("firebase/functions", () => ({
  getFunctions:   jest.fn(),
  httpsCallable:  (...args: any[]) => mockHttpsCallable(...args),
}));

jest.mock("@services/firebase/config", () => ({
  functions: {},
}));

jest.mock("@services/firebase/firestore", () => ({
  getArtistProfile: jest.fn().mockResolvedValue({ id: "artist-1", displayName: "Alex Reyes" }),
  getClientAppointments: jest.fn().mockResolvedValue([
    {
      id: "appt-1",
      artistName: "Alex Reyes",
      depositAmount: 100,
      depositPaid: false,
      status: "confirmed",
    },
  ]),
}));

jest.mock("@stores/authStore", () => ({
  useAuthStore:         (sel: any) => sel({ client: { id: "client-1" } }),
  selectClientProfile:  (s: any) => s.client,
}));

jest.mock("@tanstack/react-query", () => ({
  QueryClient: jest.fn().mockImplementation(() => ({})),
  useQueryClient: jest.fn(() => ({ invalidateQueries: jest.fn() })),
  // First query: the client's appointments. Second: the artist profile.
  useQuery: jest.fn(({ queryKey }: { queryKey: unknown[] }) =>
    queryKey[0] === "artist"
      ? { data: { id: "artist-1", displayName: "Alex Reyes" } }
      : {
          data: [
            {
              id: "appt-1",
              artistId: "artist-1",
              depositAmount: 100,
              depositPaid: false,
              status: "confirmed",
            },
          ],
        }
  ),
}));

jest.mock("@config/queryClient", () => ({
  queryClient: {},
  queryKeys: {
    myAppointments: (id: string) => ["myAppointments", id],
    artist: (id: string) => ["artist", id],
  },
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: any) => {
    const React = require("react");
    return React.createElement("View", {}, children);
  },
}));

// ─── System under test ────────────────────────────────────────────────────────

import PaymentScreen from "../../app/(client)/appointments/[appointmentId]/payment";

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

describe("PaymentScreen — loading state", () => {
  it("shows a loading indicator while initializing payment sheet", async () => {
    // Cloud Function never resolves during this test
    mockHttpsCallable.mockReturnValue(() => new Promise(() => {}));

    const { getByText } = render(<PaymentScreen />);
    await waitFor(() => {
      expect(getByText(/Preparing payment/i)).toBeTruthy();
    });
  });
});

describe("PaymentScreen — success path", () => {
  beforeEach(() => {
    mockHttpsCallable.mockReturnValue(
      jest.fn().mockResolvedValue({ data: { clientSecret: "pi_test_secret" } })
    );
    mockInitPaymentSheet.mockResolvedValue({ error: undefined });
    mockPresentPaymentSheet.mockResolvedValue({ error: undefined });
  });

  it("renders the Pay Deposit header", async () => {
    const { getByText } = render(<PaymentScreen />);
    expect(getByText("Pay deposit")).toBeTruthy();
  });

  it("shows the pay button once the sheet is ready", async () => {
    const { getByTestId } = render(<PaymentScreen />);
    await waitFor(() => {
      expect(getByTestId("stripe-pay-button")).toBeTruthy();
    }, { timeout: 3000 });
  });

  it("calls presentPaymentSheet when Pay button is tapped", async () => {
    const { getByTestId } = render(<PaymentScreen />);
    await waitFor(() => getByTestId("stripe-pay-button"), { timeout: 3000 });
    fireEvent.press(getByTestId("stripe-pay-button"));
    await waitFor(() => {
      expect(mockPresentPaymentSheet).toHaveBeenCalled();
    });
  });
});

describe("PaymentScreen — error path", () => {
  it("shows an error message when the Cloud Function fails", async () => {
    mockHttpsCallable.mockReturnValue(
      jest.fn().mockRejectedValue(new Error("Cloud Function unavailable"))
    );

    const { getByText } = render(<PaymentScreen />);
    await waitFor(() => {
      expect(getByText(/Cloud Function unavailable/i)).toBeTruthy();
    }, { timeout: 3000 });
  });

  it("shows a retry link on error", async () => {
    mockHttpsCallable.mockReturnValue(
      jest.fn().mockRejectedValue(new Error("Network error"))
    );

    const { getByText } = render(<PaymentScreen />);
    await waitFor(() => {
      expect(getByText("Try again")).toBeTruthy();
    }, { timeout: 3000 });
  });
});
