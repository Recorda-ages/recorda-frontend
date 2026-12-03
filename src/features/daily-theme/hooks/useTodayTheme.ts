import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/services/api";

import { dailyThemeService } from "../api/dailyThemeService";
import type { DailyTheme } from "../types";

export const TODAY_THEME_QUERY_KEY = ["themes", "today"] as const;

/**
 * Today's theme, or null when there is none (or the server has no themes yet): then the
 * composer just shows no theme. Refetched on focus so it turns over at midnight.
 */
export function useTodayTheme(enabled = true) {
  return useQuery<DailyTheme | null>({
    enabled,
    queryFn: async ({ signal }) => {
      try {
        return await dailyThemeService.getToday(signal);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    queryKey: TODAY_THEME_QUERY_KEY,
    retry: 1,
    staleTime: 10 * 60_000
  });
}
