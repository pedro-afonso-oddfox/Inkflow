/**
 * ARTIST PROFILE HOOK TESTS
 */

import { renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { UserRole } from "../../src/types/models";

const mockGetArtistProfile = jest.fn();

jest.mock("../../src/services/firebase/firestore", () => ({
  getArtistProfile: (...args: any[]) => mockGetArtistProfile(...args),
}));

import { useArtistProfile } from "../../src/hooks/useArtistProfile";

const MOCK_ARTIST = {
  id: "artist-1",
  displayName: "Mario Santos",
  email: "mario@inkflow.test",
  role: UserRole.ARTIST,
  bio: "Blackwork specialist",
  styles: ["blackwork", "geometric"],
  baseCity: "São Paulo",
  baseCountry: "Brazil",
  isAcceptingRequests: true,
  stats: { averageRating: 4.9, reviewCount: 87 },
};

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe("useArtistProfile", () => {
  beforeEach(() => jest.clearAllMocks());

  it("returns artist data on success", async () => {
    mockGetArtistProfile.mockResolvedValue(MOCK_ARTIST);
    const { result } = renderHook(() => useArtistProfile("artist-1"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.displayName).toBe("Mario Santos");
    expect(result.current.data?.baseCity).toBe("São Paulo");
  });

  it("returns null when artist does not exist", async () => {
    mockGetArtistProfile.mockResolvedValue(null);
    const { result } = renderHook(() => useArtistProfile("missing-id"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("is disabled when artistId is empty", () => {
    const { result } = renderHook(() => useArtistProfile(""), {
      wrapper: makeWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mockGetArtistProfile).not.toHaveBeenCalled();
  });

  it("uses the artistId as the query key", async () => {
    mockGetArtistProfile.mockResolvedValue(MOCK_ARTIST);
    const { result } = renderHook(() => useArtistProfile("artist-1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetArtistProfile).toHaveBeenCalledWith("artist-1");
  });
});
