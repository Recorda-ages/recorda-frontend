export const TRENDS_QUERY_KEY = ["trends"] as const;

export const trendQueryKeys = {
  current: () => [...TRENDS_QUERY_KEY, "current"] as const,
  history: () => [...TRENDS_QUERY_KEY, "history"] as const,
  detail: (trendId: string) => [...TRENDS_QUERY_KEY, "detail", trendId] as const,
  responses: (trendId: string, scope: "following" | "all") =>
    [...TRENDS_QUERY_KEY, "responses", trendId, scope] as const,
  response: (responseId: string) => [...TRENDS_QUERY_KEY, "response", responseId] as const,
  comments: (responseId: string) => [...TRENDS_QUERY_KEY, "comments", responseId] as const,
  user: (userId: string) => [...TRENDS_QUERY_KEY, "user", userId] as const
};
