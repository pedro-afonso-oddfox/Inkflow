/**
 * USE PORTFOLIO HOOK TESTS
 *
 * Tests the useArtistPortfolio infinite-query hook.
 */

import { renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

// ─── Firestore service mock ───────────────────────────────────────────────────

const mockGetArtistPortfolio = jest.fn();

jest.mock("../../src/services/firebase/firestore", () => ({
  getArtistPortfolio: (...args: any[]) => mockGetArtistPortfolio(...args),
}));

import { useArtistPortfolio } from "../../src/hooks/usePortfolio";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

function makePageResult(data: any[], hasMore: boolean, lastDoc: any = null) {
  return { data, hasMore, lastDoc };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("useArtistPortfolio", () => {
  beforeEach(() => jest.clearAllMocks());

  it("is disabled when artistId is undefined", () => {
    const { result } = renderHook(() => useArtistPortfolio(undefined), {
      wrapper: makeWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mockGetArtistPortfolio).not.toHaveBeenCalled();
  });

  it("is disabled when artistId is an empty string", () => {
    const { result } = renderHook(() => useArtistPortfolio(""), {
      wrapper: makeWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mockGetArtistPortfolio).not.toHaveBeenCalled();
  });

  it("fetches the first page when artistId is provided", async () => {
    const posts = [
      { id: "post-1", artistId: "artist-1", imageUrl: "https://img.test/1.jpg", isPublic: true },
      { id: "post-2", artistId: "artist-1", imageUrl: "https://img.test/2.jpg", isPublic: true },
    ];
    mockGetArtistPortfolio.mockResolvedValue(makePageResult(posts, false));

    const { result } = renderHook(() => useArtistPortfolio("artist-1"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockGetArtistPortfolio).toHaveBeenCalledWith("artist-1", null);
    expect(result.current.data?.pages[0].data).toHaveLength(2);
    expect(result.current.data?.pages[0].data[0].id).toBe("post-1");
  });

  it("returns an empty first page when there are no portfolio posts", async () => {
    mockGetArtistPortfolio.mockResolvedValue(makePageResult([], false));

    const { result } = renderHook(() => useArtistPortfolio("artist-1"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages[0].data).toHaveLength(0);
  });

  it("getNextPageParam returns lastDoc when hasMore is true", async () => {
    const fakeLastDoc = { id: "post-20", _isFakeDoc: true };
    mockGetArtistPortfolio.mockResolvedValue(
      makePageResult([{ id: "post-1" }], true, fakeLastDoc)
    );

    const { result } = renderHook(() => useArtistPortfolio("artist-1"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    // hasNextPage is derived from getNextPageParam returning a non-undefined value
    expect(result.current.hasNextPage).toBe(true);
  });

  it("getNextPageParam returns undefined (no next page) when hasMore is false", async () => {
    mockGetArtistPortfolio.mockResolvedValue(makePageResult([{ id: "post-1" }], false, null));

    const { result } = renderHook(() => useArtistPortfolio("artist-1"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.hasNextPage).toBe(false);
  });

  it("fetches the next page using lastDoc as the cursor", async () => {
    const fakeLastDoc = { id: "post-20", _isFakeDoc: true };

    // First page returns hasMore=true with a cursor
    mockGetArtistPortfolio
      .mockResolvedValueOnce(makePageResult([{ id: "post-1" }], true, fakeLastDoc))
      .mockResolvedValueOnce(makePageResult([{ id: "post-2" }], false, null));

    const { result } = renderHook(() => useArtistPortfolio("artist-1"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasNextPage).toBe(true);

    // Fetch the second page
    await result.current.fetchNextPage();

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));

    // Second call should pass the lastDoc cursor
    expect(mockGetArtistPortfolio).toHaveBeenNthCalledWith(2, "artist-1", fakeLastDoc);
    expect(result.current.data?.pages[1].data[0].id).toBe("post-2");
    expect(result.current.hasNextPage).toBe(false);
  });
});
