import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/services/api";

import { dailySongService } from "../services/dailySongService";
import type { DailySongGuessBody, DailySongToday } from "../types";

export const DAILY_SONG_QUERY_KEY = ["daily-song"] as const;
const TODAY_KEY = [...DAILY_SONG_QUERY_KEY, "today"] as const;
const FRIENDS_KEY = [...DAILY_SONG_QUERY_KEY, "friends"] as const;
const STATS_KEY = [...DAILY_SONG_QUERY_KEY, "stats"] as const;

/** Today's game for this player; null when there is no game (404: off or no song). */
export function useDailySongToday() {
  return useQuery<DailySongToday | null>({
    queryFn: async ({ signal }) => {
      try {
        return await dailySongService.getToday(signal);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    queryKey: TODAY_KEY,
    // The day turns at midnight: fresh on each visit.
    refetchOnMount: "always",
    retry: false,
    staleTime: 60_000
  });
}

export function useDailySongFriends(enabled = true) {
  return useQuery({
    enabled,
    queryFn: async ({ signal }) => (await dailySongService.getFriends(signal)).items,
    queryKey: FRIENDS_KEY,
    retry: false,
    staleTime: 60_000
  });
}

export function useDailySongStats(enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => dailySongService.getStats(signal),
    queryKey: STATS_KEY,
    retry: false,
    staleTime: 60_000
  });
}

/** A guess or a skip. The answer replaces today's state; stats and friends follow. */
export function useDailySongGuess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: DailySongGuessBody) => dailySongService.guess(body),
    onSuccess: (response) => {
      const { last_result: _last, ...today } = response;
      queryClient.setQueryData<DailySongToday | null>(TODAY_KEY, today);
      if (today.status !== "playing") {
        void queryClient.invalidateQueries({ queryKey: STATS_KEY });
        void queryClient.invalidateQueries({ queryKey: FRIENDS_KEY });
      }
    }
  });
}
