import { useQuery } from "@tanstack/react-query";

import { rankingService } from "../services/rankingService";
import type { RankingPeriod, RankingScope } from "../types";

export const RANKING_QUERY_KEY = ["ranking"] as const;

export function useRanking(period: RankingPeriod, scope: RankingScope, limit: number) {
  return useQuery({
    queryFn: ({ signal }) => rankingService.getRanking({ limit, period, scope }, signal),
    queryKey: [...RANKING_QUERY_KEY, period, scope, limit],
    // Counts move with every post: fresh on each visit, but not on every re-render.
    refetchOnMount: "always",
    staleTime: 60_000
  });
}
