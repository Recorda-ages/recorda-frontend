import { useQuery } from "@tanstack/react-query";

import { musicService } from "../services/musicService";

/** Songs trending on Deezer, suggested before a search is typed. */
export function usePopularTracks(enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => musicService.getPopularTracks(signal),
    queryKey: ["music", "tracks", "popular"],
    retry: false,
    staleTime: 30 * 60_000
  });
}
