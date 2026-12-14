import { PROFILE_COVER_MAX_IMAGES } from "../components/ProfileCoverHeader";
import type { ProfileCover, ProfileRead, RecordaGridItem } from "../types";

/** How many of the person's pictures the cover editor offers to pick from. */
export const PROFILE_COVER_CANDIDATES = 24;

/**
 * Pictures for the profile cover, from what the person already chose: the favorite song's
 * cover, the favorite artists' pictures and the songs of their latest Recordas. Duplicates
 * and empty URLs (Deezer without a cover) are dropped.
 * This is the AUTO cover; `coverImagesFor` applies the one the person chose.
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

/** Every picture of the person's music, without repeats: what the cover editor offers. */
export function profileCoverCandidates(
  favoriteSong: ProfileRead["favorite_song"],
  artists: readonly { pictureUrl?: string | null }[],
  recordas: readonly Pick<RecordaGridItem, "song_cover_url">[]
): string[] {
  const urls = [
    favoriteSong?.cover_url,
    ...artists.map((artist) => artist.pictureUrl),
    ...recordas.map((recorda) => recorda.song_cover_url)
  ].filter((url): url is string => Boolean(url));
  return [...new Set(urls)].slice(0, PROFILE_COVER_CANDIDATES);
}

/** The pictures the cover shows: the chosen ones, the photo, or the automatic set. */
export function coverImagesFor(cover: ProfileCover | undefined, automatic: string[]): string[] {
  if (cover?.mode === "MUSIC" && cover.image_urls.length > 0) {
    return cover.image_urls.slice(0, PROFILE_COVER_MAX_IMAGES);
  }
  if (cover?.mode === "PHOTO" && cover.photo_url) return [cover.photo_url];
  return automatic;
}
