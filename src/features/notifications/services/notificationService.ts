import { authApiClient } from "@/services/api";

import type { FollowRequestDecision, NotificationPage } from "../types";

export const notificationService = {
  list: (limit: number, offset: number, signal?: AbortSignal) =>
    // include_trends asks for the trend notifications too; servers without them ignore it.
    authApiClient.get<NotificationPage>(
      `/notifications?limit=${limit}&offset=${offset}&include_trends=true`,
      { signal }
    ),

  markAllAsRead: () => authApiClient.post<void>("/notifications/read-all"),

  respondToFollowRequest: (followId: string, decision: FollowRequestDecision) =>
    authApiClient.patch<void>(`/follow-requests/${followId}`, { action: decision })
};
