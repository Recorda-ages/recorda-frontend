import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { I18nextProvider } from "react-i18next";
import { PaperProvider } from "react-native-paper";

import { ToastProvider } from "@/components/ui/ToastProvider";
import { AUTH_ME_QUERY_KEY } from "@/features/auth/api/getCurrentUser";
import type {
  CurrentTrend,
  TrendDetail,
  TrendHistoryItem,
  TrendResponse,
  TrendResponseItem
} from "@/features/trends/types";
import { i18n } from "@/i18n";
import { ApiError, AUTH_TOKEN_QUERY_KEY } from "@/services/api";
import { paperTheme } from "@/theme";

export const ME = "me-1";

export function buildItem(position: number, overrides: Partial<TrendResponseItem> = {}) {
  return {
    deezer_id: `d${position}`,
    image_url: `https://cdn.example.com/${position}.jpg`,
    item_type: "ALBUM",
    position,
    subtitle: `Artist ${position}`,
    title: `Album ${position}`,
    ...overrides
  } satisfies TrendResponseItem;
}

export function buildTrend(overrides: Partial<TrendDetail> = {}): TrendDetail {
  return {
    following_responses: [],
    item_count: 3,
    item_type: "ALBUM",
    my_response_id: null,
    prompt: "Os discos que contam sua história",
    responses_count: 12,
    scope_artist_name: null,
    scope_deezer_artist_id: null,
    title: "3 álbuns que contam",
    trend_id: "trend-1",
    week_start: "2026-11-30",
    ...overrides
  };
}

export function buildCurrentTrend(overrides: Partial<CurrentTrend> = {}): CurrentTrend {
  return { ...buildTrend(), next_trend_at: "2026-12-07T03:00:00Z", ...overrides };
}

export function buildHistoryItem(overrides: Partial<TrendHistoryItem> = {}): TrendHistoryItem {
  const { following_responses: _following, ...trend } = buildTrend();
  return {
    ...trend,
    is_current: false,
    last_week_start: "2026-11-23",
    preview_images: ["https://cdn.example.com/1.jpg"],
    ...overrides
  };
}

export function buildResponse(overrides: Partial<TrendResponse> = {}): TrendResponse {
  const { trend_id, item_count, item_type, prompt, title } = buildTrend();
  return {
    author: { profile_picture_url: null, user_id: "user-2", username: "maria" },
    comments_count: 2,
    created_at: "2026-12-01T12:00:00Z",
    is_liked: false,
    items: [buildItem(1), buildItem(2), buildItem(3)],
    layout: "LIST",
    likes_count: 5,
    response_id: "resp-1",
    theme: "COVER",
    trend: {
      item_count,
      item_type,
      prompt,
      scope_artist_name: null,
      scope_deezer_artist_id: null,
      title,
      trend_id,
      week_start: "2026-11-30"
    },
    via: null,
    ...overrides
  };
}

export const notFound = () => new ApiError("NOT_FOUND", "Not found", 404, null);
export const apiError = (status: number) => new ApiError("ERR", "Error", status, null);

export function createClient(userId: string | null = ME) {
  const client = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      queries: { gcTime: Infinity, retry: false }
    }
  });
  client.setQueryData(AUTH_TOKEN_QUERY_KEY, null);
  if (userId) {
    client.setQueryData(AUTH_ME_QUERY_KEY, {
      name: "Me",
      onboarding_completed: true,
      role: "USER",
      user_id: userId,
      username: "me"
    });
  }
  return client;
}

export function renderWithProviders(ui: ReactElement, client = createClient()) {
  const utils = render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <PaperProvider theme={paperTheme}>
          <ToastProvider>{ui}</ToastProvider>
        </PaperProvider>
      </I18nextProvider>
    </QueryClientProvider>
  );
  return { ...utils, client };
}
