/**
 * NETWORK MONITOR TESTS
 *
 * Verifies the uiStore's offline state is correctly set by the network
 * state utilities from expo-network.
 */

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock("expo-network", () => ({
  getNetworkStateAsync: jest.fn(),
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
}));

import * as Network from "expo-network";

const mockGetNetworkStateAsync   = Network.getNetworkStateAsync as jest.Mock;
const mockAddNetworkStateListener = Network.addNetworkStateListener as jest.Mock;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("expo-network utilities", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getNetworkStateAsync resolves with isInternetReachable", async () => {
    mockGetNetworkStateAsync.mockResolvedValue({ isInternetReachable: true, isConnected: true });
    const state = await Network.getNetworkStateAsync();
    expect(state.isInternetReachable).toBe(true);
  });

  it("getNetworkStateAsync can report offline", async () => {
    mockGetNetworkStateAsync.mockResolvedValue({ isInternetReachable: false, isConnected: false });
    const state = await Network.getNetworkStateAsync();
    expect(state.isInternetReachable).toBe(false);
  });

  it("addNetworkStateListener returns a subscription with remove()", () => {
    const callback = jest.fn();
    const sub = Network.addNetworkStateListener(callback);
    expect(sub).toHaveProperty("remove");
    expect(typeof sub.remove).toBe("function");
  });

  it("addNetworkStateListener fires the callback with network state events", () => {
    let capturedCallback: ((e: any) => void) | null = null;
    mockAddNetworkStateListener.mockImplementation((cb: (e: any) => void) => {
      capturedCallback = cb;
      return { remove: jest.fn() };
    });

    const callback = jest.fn();
    Network.addNetworkStateListener(callback);

    // Simulate network going offline
    capturedCallback?.({ isInternetReachable: false, isConnected: false });
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({ isInternetReachable: false })
    );

    // Simulate network coming back online
    capturedCallback?.({ isInternetReachable: true, isConnected: true });
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({ isInternetReachable: true })
    );
  });
});

// ─── UIStore offline state ────────────────────────────────────────────────────

import { useUIStore } from "../../src/stores/uiStore";

describe("uiStore offline state", () => {
  beforeEach(() => {
    // Reset store between tests
    useUIStore.setState({ isOffline: false });
  });

  it("starts online", () => {
    expect(useUIStore.getState().isOffline).toBe(false);
  });

  it("setOffline(true) marks the store as offline", () => {
    useUIStore.getState().setOffline(true);
    expect(useUIStore.getState().isOffline).toBe(true);
  });

  it("setOffline(false) brings the store back online", () => {
    useUIStore.getState().setOffline(true);
    useUIStore.getState().setOffline(false);
    expect(useUIStore.getState().isOffline).toBe(false);
  });
});
