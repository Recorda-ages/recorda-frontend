import { useQuery } from "@tanstack/react-query";

import { getStartedService } from "../api/getStartedService";

export const WELCOME_COVERS_QUERY_KEY = ["get-started", "covers"] as const;

/**
 * Album covers of popular tracks: the welcome screen's wall, and the sample filling an
 * empty trend card. Fetched once and kept; nothing is shown while it loads or fails.
 */
export function useWelcomeCovers() {
  const covers = useQuery({
    queryFn: ({ signal }) => getStartedService.getWelcomeCovers(signal),
    queryKey: WELCOME_COVERS_QUERY_KEY,
    retry: false,
    staleTime: Infinity
  });
  return covers.data ?? [];
}
