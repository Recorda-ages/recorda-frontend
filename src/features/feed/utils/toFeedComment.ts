import { resolveApiAssetUrl } from "@/services/api";

import type { FeedComment, RecordaCommentResponse } from "../types";

export function toFeedComment(comment: RecordaCommentResponse): FeedComment {
  return {
    id: comment.comment_id,
    userId: comment.user_id,
    text: comment.content,
    username: comment.username,
    avatarUrl: comment.avatar_url ? resolveApiAssetUrl(comment.avatar_url) : null,
    createdAt: comment.created_at
  };
}
