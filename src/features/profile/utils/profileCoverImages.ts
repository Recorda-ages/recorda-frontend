import { PROFILE_COVER_MAX_IMAGES } from "../components/ProfileCoverHeader";
import type { ProfileRead, RecordaGridItem } from "../types";

/**
 * Pictures for the profile cover, from what the person already chose: the favorite song's
 * cover, the favorite artists' pictures and the songs of their latest Recordas. Duplicates
 * and empty URLs (Deezer without a cover) are dropped.
 *
 * A cover chosen by the person ("Personalizar capa") needs backend support and isn't here.
 */
export function profileCoverImages(
  favoriteSong: ProfileRead["favorite_song"],
  artists: readonly { pictureUrl?: string | null }[],
  recordas: readonly Pick<RecordaGridItem, "song_cover_url">[]
): string[] {
  const urls = [
    favoriteSong?.cover_url,
    ...artists.map((artist) => artist.pictureUrl),
    ...recordas.map((recorda) => recorda.song_cover_url)
  ].filter((url): url is string => Boolean(url));
  return [...new Set(urls)].slice(0, PROFILE_COVER_MAX_IMAGES);
}
