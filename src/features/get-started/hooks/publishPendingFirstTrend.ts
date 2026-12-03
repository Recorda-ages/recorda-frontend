import { queryClient } from "@/app/providers/queryClient";
import { trendService } from "@/features/trends/api/trendService";
import { markWeeklyTrendSeen } from "@/features/trends/hooks/useWeeklyTrendGate";
import { TRENDS_QUERY_KEY } from "@/features/trends/queryKeys";
import { ApiError } from "@/services/api";

import { firstTrendDraft } from "../state/firstTrendDraft";

export type PendingFirstTrendResult = "already-posted" | "failed" | "none" | "posted";

/**
 * Posts the card made before signing up, right after the account exists (sign-up or
 * sign-in). Runs once: the draft is dropped whatever the outcome, so a failure never
 * retries in a loop; the trend of the week stays open to answer from the Feed.
 */
export async function publishPendingFirstTrend(userId: string): Promise<PendingFirstTrendResult> {
  const draft = firstTrendDraft.get();
  if (!draft) return "none";
  firstTrendDraft.clear();

  try {
    await trendService.createResponse(draft.trendId, draft.payload);
    await markWeeklyTrendSeen(userId, draft.trendId);
    void queryClient.invalidateQueries({ queryKey: TRENDS_QUERY_KEY });
    return "posted";
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      await markWeeklyTrendSeen(userId, draft.trendId);
      return "already-posted";
    }
    return "failed";
  }
}
