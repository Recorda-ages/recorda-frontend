import { useMutation, useQueryClient } from "@tanstack/react-query";

import { TRENDS_QUERY_KEY, trendQueryKeys } from "../queryKeys";
import { trendService } from "../api/trendService";
import type { CreateTrendResponsePayload } from "../types";

export function usePublishTrendResponse(trendId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateTrendResponsePayload) =>
      trendService.createResponse(trendId, payload),
    onSuccess: (created) => {
      queryClient.setQueryData(trendQueryKeys.response(created.response_id), created);
      void queryClient.invalidateQueries({ queryKey: TRENDS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
    }
  });
}

export function useTrendLikeMutation() {
  return useMutation({
    mutationFn: ({ liked, responseId }: { liked: boolean; responseId: string }) =>
      trendService.setLike(responseId, liked)
  });
}

export function useDeleteTrendResponse(onDeleted?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (responseId: string) => trendService.deleteResponse(responseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TRENDS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      onDeleted?.();
    }
  });
}
