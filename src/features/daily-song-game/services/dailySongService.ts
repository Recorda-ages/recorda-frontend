import { authApiClient, buildApiUrl } from "@/services/api";

import type {
  DailySongFriendPlay,
  DailySongGuessBody,
  DailySongGuessResponse,
  DailySongStats,
  DailySongToday
} from "../types";

const BASE = "/games/daily-song";

export const dailySongService = {
  /**
   * The clip cut to what this player has unlocked. The seconds only bust the player's
   * cache: the server cuts it from the player's own state, never from the query.
   */
  audioUrl: (unlockedSeconds: number) => buildApiUrl(`${BASE}/today/audio?s=${unlockedSeconds}`),
  getFriends: (signal?: AbortSignal) =>
    authApiClient.get<{ items: DailySongFriendPlay[] }>(`${BASE}/friends`, { signal }),
  getStats: (signal?: AbortSignal) =>
    authApiClient.get<DailySongStats>(`${BASE}/me/stats`, { signal }),
  getToday: (signal?: AbortSignal) =>
    authApiClient.get<DailySongToday>(`${BASE}/today`, { signal }),
  guess: (body: DailySongGuessBody) =>
    authApiClient.post<DailySongGuessResponse>(`${BASE}/today/guess`, body)
};
