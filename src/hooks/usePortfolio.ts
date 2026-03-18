import { useInfiniteQuery } from "@tanstack/react-query";
import { QueryDocumentSnapshot } from "firebase/firestore";
import { getArtistPortfolio } from "@services/firebase/firestore";
import { queryKeys } from "@config/queryClient";

export function useArtistPortfolio(artistId: string | undefined) {
  return useInfiniteQuery({
    queryKey: queryKeys.artistPortfolio(artistId ?? ""),
    queryFn: ({ pageParam }) =>
      getArtistPortfolio(artistId!, pageParam as QueryDocumentSnapshot | null),
    initialPageParam: null as QueryDocumentSnapshot | null,
    getNextPageParam: (lastPage) => lastPage.hasMore ? lastPage.lastDoc : undefined,
    enabled: !!artistId,
  });
}
