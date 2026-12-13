import { authApiClient } from "@/services/api";

import type { RankingPeriod, RankingResponse, RankingScope } from "../types";

export const rankingService = {
  getRanking: (
    {
      limit,
      period,
      scope
    }: Readonly<{ limit: number; period: RankingPeriod; scope: RankingScope }>,
    signal?: AbortSignal
  ) =>
    authApiClient.get<RankingResponse>(`/rankings?period=${period}&scope=${scope}&limit=${limit}`, {
      signal
    })
};
