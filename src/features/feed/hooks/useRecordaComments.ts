import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { trendService } from "@/features/trends/api/trendService";
import { trendQueryKeys } from "@/features/trends/queryKeys";

import { recordaCommentsQueryKey } from "../queryKeys";
import { feedService } from "../services/feedService";
import type { RecordaCommentResponse } from "../types";

/** What the comments belong to: a Recorda, or a trend response (same comment shape). */
export type CommentsSource = "recorda" | "trend";

function commentsApi(source: CommentsSource, targetId: string) {
  if (source === "trend") {
    return {
      create: (content: string) => trendService.createComment(targetId, content),
      list: (signal?: AbortSignal) => trendService.getComments(targetId, signal),
      queryKey: trendQueryKeys.comments(targetId) as readonly unknown[],
      remove: (commentId: string) => trendService.deleteComment(targetId, commentId)
    };
  }
  return {
    create: (content: string) => feedService.createComment(targetId, content),
    list: (signal?: AbortSignal) => feedService.getComments(targetId, signal),
    queryKey: recordaCommentsQueryKey(targetId) as readonly unknown[],
    remove: (commentId: string) => feedService.deleteComment(commentId)
  };
}

/**
 * A Recorda's comments, with sending and deleting. Shared by the details screen and the
 * Feed's comments sheet, so both read and update the same cache.
 */
export function useRecordaComments(
  recordaId: string,
  enabled = true,
  source: CommentsSource = "recorda"
) {
  const queryClient = useQueryClient();
  const api = commentsApi(source, recordaId);
  const { queryKey } = api;

  const comments = useQuery({
    enabled,
    queryKey,
    queryFn: ({ signal }) => api.list(signal)
  });

  const createComment = useMutation({
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    mutationFn: (content: string) => api.create(content),
    onSuccess: (created) => {
      queryClient.setQueryData<RecordaCommentResponse[]>(queryKey, (current = []) => [
        ...current,
        created
      ]);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
  });

  const removeComment = useMutation({
    mutationFn: (commentId: string) => api.remove(commentId),
    onSuccess: (_result, commentId) => {
      queryClient.setQueryData<RecordaCommentResponse[]>(queryKey, (current) =>
        current?.filter((item) => item.comment_id !== commentId)
      );
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
  });

  return { comments, createComment, removeComment };
}
