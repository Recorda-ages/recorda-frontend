import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { recordaCommentsQueryKey } from "../queryKeys";
import { feedService } from "../services/feedService";
import type { RecordaCommentResponse } from "../types";

/**
 * A Recorda's comments, with sending and deleting. Shared by the details screen and the
 * Feed's comments sheet, so both read and update the same cache.
 */
export function useRecordaComments(recordaId: string, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = recordaCommentsQueryKey(recordaId);

  const comments = useQuery({
    enabled,
    queryKey,
    queryFn: ({ signal }) => feedService.getComments(recordaId, signal)
  });

  const createComment = useMutation({
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    mutationFn: (content: string) => feedService.createComment(recordaId, content),
    onSuccess: (created) => {
      queryClient.setQueryData<RecordaCommentResponse[]>(queryKey, (current = []) => [
        ...current,
        created
      ]);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
  });

  const removeComment = useMutation({
    mutationFn: (commentId: string) => feedService.deleteComment(commentId),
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
