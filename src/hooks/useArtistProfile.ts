/**
 * useArtistProfile HOOK
 *
 * 📚 LESSON: Custom hooks encapsulate data-fetching logic.
 * A hook is a function that starts with `use` and can call other hooks.
 *
 * useQuery from TanStack Query handles:
 * - Fetching the data
 * - Caching it (so it doesn't re-fetch on every navigation)
 * - Tracking loading/error states
 * - Background re-fetching when data is stale
 *
 * Your component just calls `useArtistProfile(id)` and gets back
 * `{ data, isLoading, error }` — no useState, no useEffect needed!
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getArtistProfile,
  updateArtistProfile,
  getExploreArtists,
} from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";
import { ArtistProfile } from "@/types/models";

export function useArtistProfile(artistId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.artist(artistId ?? ""),
    queryFn: () => getArtistProfile(artistId!),
    enabled: !!artistId, // Don't run if artistId is undefined
  });
}

export function useUpdateArtistProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      artistId,
      updates,
    }: {
      artistId: string;
      updates: Partial<ArtistProfile>;
    }) => updateArtistProfile(artistId, updates),

    // 📖 onSuccess fires after the mutation succeeds.
    // We invalidate the cache so the UI refreshes with fresh data.
    onSuccess: (_, { artistId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.artist(artistId) });
    },
  });
}

export function useExploreArtists(filters?: { style?: string; city?: string }) {
  return useQuery({
    queryKey: queryKeys.exploreArtists(filters),
    queryFn: () => getExploreArtists(filters),
    staleTime: 1000 * 60 * 2, // Re-fetch after 2 minutes
  });
}
