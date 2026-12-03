import { authApiClient } from "@/services/api";

import type { DailyTheme } from "../types";

export const dailyThemeService = {
  getToday: (signal?: AbortSignal) => authApiClient.get<DailyTheme>("/themes/today", { signal }),

  getUpcoming: (days: number, signal?: AbortSignal) =>
    authApiClient.get<DailyTheme[]>(`/themes/upcoming?days=${days}`, { signal })
};
