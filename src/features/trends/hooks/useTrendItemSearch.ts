import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { musicService } from "@/features/music/services/musicService";

import { trendService } from "../api/trendService";
import type { TrendItemType, TrendPick } from "../types";

/** Album, artist or song search, mapped to the picks a trend response is made of. */
export function useTrendItemSearch(itemType: TrendItemType, q: string) {
  const query = q.trim();

  return useQuery<TrendPick[]>({
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      if (itemType === "ALBUM") {
        const albums = await trendService.searchAlbums(query, signal);
        return albums.map((album) => ({
          deezerId: String(album.id),
          imageUrl: album.cover_url,
          itemType,
          subtitle: album.artist || null,
          title: album.title
        }));
      }
      if (itemType === "ARTIST") {
        const artists = await musicService.searchArtists(query, signal);
        return artists.map((artist) => ({
          deezerId: String(artist.id),
          imageUrl: artist.picture_url,
          itemType,
          subtitle: null,
          title: artist.name
        }));
      }
      const tracks = await musicService.searchTracks(query, signal);
      return tracks.map((track) => ({
        deezerId: String(track.id),
        imageUrl: track.cover_url,
        itemType,
        subtitle: track.artist,
        title: track.title
      }));
    },
    queryKey: ["trends", "search", itemType, query],
    retry: false,
    staleTime: 30_000
  });
}
