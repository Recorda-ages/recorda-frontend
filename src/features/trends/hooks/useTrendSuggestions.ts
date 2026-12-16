import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { musicService } from "@/features/music/services/musicService";
import { ApiError } from "@/services/api";

import { trendService } from "../api/trendService";
import type { TrendItemType, TrendPick } from "../types";
import { albumToPick } from "./useTrendItemSearch";

/** Suggestions shown before anything is typed. A handful, so the list stays short. */
export const TREND_SUGGESTION_COUNT = 12;

/**
 * What is trending on Deezer for the kind of item being picked (albums, artists or songs),
 * ready to tap before typing a search. An older server without the album chart answers
 * 404: then there are simply no album suggestions.
 */
export function useTrendSuggestions(itemType: TrendItemType, enabled = true) {
  const { t } = useTranslation();
  return useQuery<TrendPick[]>({
    enabled,
    queryFn: async ({ signal }) => {
      if (itemType === "ALBUM") {
        try {
          const albums = await trendService.getPopularAlbums(signal);
          return albums.slice(0, TREND_SUGGESTION_COUNT).map((album) => albumToPick(album, t));
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) return [];
          throw error;
        }
      }
      if (itemType === "ARTIST") {
        const artists = await musicService.getPopularArtists(signal);
        return artists.slice(0, TREND_SUGGESTION_COUNT).map((artist) => ({
          deezerId: String(artist.id),
          imageUrl: artist.picture_url,
          itemType,
          subtitle: null,
          title: artist.name
        }));
      }
      const tracks = await musicService.getPopularTracks(signal);
      return tracks.slice(0, TREND_SUGGESTION_COUNT).map((track) => ({
        deezerId: String(track.id),
        imageUrl: track.cover_url,
        itemType,
        subtitle: track.artist,
        title: track.title
      }));
    },
    queryKey: ["trends", "suggestions", itemType],
    retry: false,
    staleTime: 30 * 60_000
  });
}
