import { keepPreviousData, type InfiniteData, useInfiniteQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import { musicService } from "@/features/music/services/musicService";

import { trendService } from "../api/trendService";
import type { Album, TrendItemType, TrendPick } from "../types";

/** The server pages album search 50 at a time, up to Deezer's 300 results. */
export const ALBUM_PAGE_SIZE = 50;
const ALBUM_MAX_RESULTS = 300;
const NAMED_RELEASES = new Set(["single", "ep", "compile"]);

function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

/** An album as a pick: the artist, and "Single" or "EP" when it is one. */
export function albumToPick(album: Album, t: TFunction): TrendPick {
  const kind =
    album.record_type && NAMED_RELEASES.has(album.record_type)
      ? t(`trends.build.releaseType.${album.record_type}`)
      : null;
  return {
    deezerId: String(album.id),
    imageUrl: album.cover_url,
    itemType: "ALBUM",
    subtitle: [album.artist, kind].filter(Boolean).join(" · ") || null,
    title: album.title
  };
}

/**
 * Album, artist or song search, mapped to the picks a trend response is made of. Albums
 * page in as the list scrolls (`fetchNextPage`); artists and songs come in one page.
 */
export function useTrendItemSearch(itemType: TrendItemType, q: string) {
  const query = q.trim();
  const { t } = useTranslation();

  return useInfiniteQuery<TrendPick[], Error, TrendPick[], readonly unknown[], number>({
    enabled: query.length > 0,
    getNextPageParam: (lastPage, _all, offset) => {
      if (itemType !== "ALBUM" || lastPage.length === 0) return undefined;
      const next = offset + ALBUM_PAGE_SIZE;
      return next < ALBUM_MAX_RESULTS ? next : undefined;
    },
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam, signal }) => {
      if (itemType === "ALBUM") {
        const albums = await trendService.searchAlbums(query, signal, pageParam);
        return albums.map((album) => albumToPick(album, t));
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
    // Pages can repeat an album, or the same release under another id.
    select: (data: InfiniteData<TrendPick[], number>) => {
      const seen = new Set<string>();
      return data.pages.flat().filter((pick) => {
        const keys = [pick.deezerId, `${normalize(pick.title)}|${normalize(pick.subtitle ?? "")}`];
        if (keys.some((key) => seen.has(key))) return false;
        keys.forEach((key) => seen.add(key));
        return true;
      });
    },
    staleTime: 30_000
  });
}
