import { type InfiniteData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { feedService } from "@/features/feed/services/feedService";
import { ApiError } from "@/services/api";

import { trendQueryKeys } from "../queryKeys";
import { type TimelineScope, trendService } from "../api/trendService";
import type { CurrentTrend, TimelinePage, TrendResponsePage } from "../types";

function isNotFound(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The trend of the week, the same for everyone. Null when trends are switched off on the
 * server (every trend route answers 404), so callers just hide the trend UI.
 */
export function useCurrentTrend(enabled = true) {
  return useQuery<CurrentTrend | null>({
    enabled,
    queryFn: async ({ signal }) => {
      try {
        return await trendService.getCurrentTrend(signal);
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    queryKey: trendQueryKeys.current(),
    staleTime: 5 * 60_000
  });
}

/** Every released trend, the current one first. Any of them can still be made. */
export function useTrendHistory(enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => trendService.getHistory(signal),
    queryKey: trendQueryKeys.history(),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    staleTime: 5 * 60_000
  });
}

export function useTrendDetail(trendId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => trendService.getTrend(trendId, signal),
    queryKey: trendQueryKeys.detail(trendId),
    retry: (count, error) => !isNotFound(error) && count < 2
  });
}

export function useTrendResponse(responseId: string) {
  return useQuery({
    queryFn: ({ signal }) => trendService.getResponse(responseId, signal),
    queryKey: trendQueryKeys.response(responseId),
    retry: (count, error) => !isNotFound(error) && count < 2
  });
}

function usePagedResponses(
  queryKey: readonly unknown[],
  fetchPage: (cursor: string | null, signal: AbortSignal) => Promise<TrendResponsePage>,
  enabled: boolean
) {
  return useInfiniteQuery<
    TrendResponsePage,
    Error,
    InfiniteData<TrendResponsePage, string | null>,
    readonly unknown[],
    string | null
  >({
    enabled,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    queryKey
  });
}

export function useTrendResponses(trendId: string, scope: "following" | "all", enabled = true) {
  return usePagedResponses(
    trendQueryKeys.responses(trendId, scope),
    (cursor, signal) => trendService.getTrendResponses(trendId, scope, cursor, signal),
    enabled && Boolean(trendId)
  );
}

/** The profile's "Trends" tab. */
export function useUserTrendResponses(userId: string | undefined, enabled: boolean) {
  return usePagedResponses(
    trendQueryKeys.user(userId ?? ""),
    (cursor, signal) => trendService.getUserResponses(userId ?? "", cursor, signal),
    enabled && Boolean(userId)
  );
}

/**
 * Scopes whose timeline answered 404 on the first page (a server without the timeline yet):
 * the rest of that list keeps paging through the old feed, with its own cursor.
 */
const legacyScopes = new Set<TimelineScope>();

async function fetchTimelinePage(
  scope: TimelineScope,
  cursor: string | null,
  signal: AbortSignal
): Promise<TimelinePage> {
  if (cursor === null) legacyScopes.delete(scope);
  if (!legacyScopes.has(scope)) {
    try {
      return await trendService.getTimeline(scope, cursor, signal);
    } catch (error) {
      if (cursor !== null || !isNotFound(error)) throw error;
      legacyScopes.add(scope);
    }
  }
  const page =
    scope === "general"
      ? await feedService.getGeneralFeed(cursor, signal)
      : await feedService.getFollowingFeed(cursor, signal);
  return {
    items: page.items.map((recorda) => ({ kind: "RECORDA" as const, recorda })),
    next_cursor: page.next_cursor
  };
}

/** The Feed: Recordas and trend posts on the same cursor. */
export function useTimeline(scope: TimelineScope, enabled: boolean) {
  return useInfiniteQuery<
    TimelinePage,
    Error,
    InfiniteData<TimelinePage, string | null>,
    ["feed", "timeline", TimelineScope],
    string | null
  >({
    enabled,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => fetchTimelinePage(scope, pageParam, signal),
    queryKey: ["feed", "timeline", scope]
  });
}
