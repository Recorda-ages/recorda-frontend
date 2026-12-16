import { apiClient, authApiClient } from "@/services/api";
import type { RecordaCommentResponse, RecordaLikeState } from "@/features/feed/types";

import type {
  Album,
  CreateTrendResponsePayload,
  CurrentTrend,
  TimelinePage,
  TrendDetail,
  TrendHistory,
  TrendResponse,
  TrendResponsePage
} from "../types";

const id = encodeURIComponent;

function withQuery(path: string, params: Record<string, string | number | null | undefined>) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join("&");
  return query ? `${path}?${query}` : path;
}

export type TimelineScope = "following" | "general";

export const trendService = {
  getTimeline: (scope: TimelineScope, cursor: string | null, signal?: AbortSignal) =>
    authApiClient.get<TimelinePage>(withQuery("/feed/timeline", { cursor, scope }), { signal }),

  getCurrentTrend: (signal?: AbortSignal) =>
    authApiClient.get<CurrentTrend>("/trends/current", { signal }),

  getHistory: (signal?: AbortSignal) =>
    authApiClient.get<TrendHistory>("/trends/history", { signal }),

  getTrend: (trendId: string, signal?: AbortSignal) =>
    authApiClient.get<TrendDetail>(`/trends/${id(trendId)}`, { signal }),

  getTrendResponses: (
    trendId: string,
    scope: "following" | "all",
    cursor: string | null,
    signal?: AbortSignal
  ) =>
    authApiClient.get<TrendResponsePage>(
      withQuery(`/trends/${id(trendId)}/responses`, { cursor, scope }),
      { signal }
    ),

  createResponse: (trendId: string, payload: CreateTrendResponsePayload) =>
    authApiClient.post<TrendResponse>(`/trends/${id(trendId)}/responses`, payload),

  getResponse: (responseId: string, signal?: AbortSignal) =>
    authApiClient.get<TrendResponse>(`/trend-responses/${id(responseId)}`, { signal }),

  deleteResponse: (responseId: string) =>
    authApiClient.delete<void>(`/trend-responses/${id(responseId)}`),

  setLike: (responseId: string, liked: boolean) =>
    liked
      ? authApiClient.post<RecordaLikeState>(`/trend-responses/${id(responseId)}/like`)
      : authApiClient.delete<RecordaLikeState>(`/trend-responses/${id(responseId)}/like`),

  getComments: (responseId: string, signal?: AbortSignal) =>
    authApiClient.get<RecordaCommentResponse[]>(`/trend-responses/${id(responseId)}/comments`, {
      signal
    }),

  createComment: (responseId: string, content: string) =>
    authApiClient.post<RecordaCommentResponse>(`/trend-responses/${id(responseId)}/comments`, {
      content
    }),

  deleteComment: (responseId: string, commentId: string) =>
    authApiClient.delete<void>(`/trend-responses/${id(responseId)}/comments/${id(commentId)}`),

  getUserResponses: (userId: string, cursor: string | null, signal?: AbortSignal) =>
    authApiClient.get<TrendResponsePage>(
      withQuery(`/users/${id(userId)}/trend-responses`, { cursor }),
      { signal }
    ),

  // Public, like the other music searches: visitors build their first card with it.
  // Paged by `offset` (50 a page, up to Deezer's 300 results).
  /** Deezer's album chart, suggested before a search is typed. */
  getPopularAlbums: (signal?: AbortSignal) =>
    apiClient.get<Album[]>("/music/albums/popular", { signal }),
  searchAlbums: (q: string, signal?: AbortSignal, offset = 0) =>
    apiClient.get<Album[]>(
      withQuery("/music/albums/search", { offset: offset || null, q: q.trim() }),
      { signal }
    )
};
