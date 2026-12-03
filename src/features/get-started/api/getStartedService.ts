import { musicService } from "@/features/music/services/musicService";
import type { CurrentTrend } from "@/features/trends/types";
import { apiClient, ApiError } from "@/services/api";

export type UsernameAvailability = Readonly<{ available: boolean; username: string }>;

function isNotFound(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

export const getStartedService = {
  /** The trend of the week, readable without an account. Null when trends are off. */
  getCurrentTrend: async (signal?: AbortSignal): Promise<CurrentTrend | null> => {
    try {
      return await apiClient.get<CurrentTrend>("/trends/current", { signal });
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },

  /** Null when the server can't say (older server without the route): sign-up decides. */
  checkUsername: async (
    username: string,
    signal?: AbortSignal
  ): Promise<UsernameAvailability | null> => {
    try {
      return await apiClient.get<UsernameAvailability>(
        `/auth/username-available?username=${encodeURIComponent(username)}`,
        { signal }
      );
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },

  /** Album covers for the welcome wall, from the most played songs. */
  getWelcomeCovers: async (signal?: AbortSignal): Promise<string[]> => {
    const tracks = await musicService.getPopularTracks(signal);
    const covers = tracks.flatMap((track) => (track.cover_url ? [track.cover_url] : []));
    return [...new Set(covers)];
  }
};
