/**
 * Deezer CDN pictures carry their size in the file name
 * (`.../images/cover/<hash>/250x250-000000-80-0-0.jpg`). The backend stores the 250 px
 * ("medium") version, which is blurry when drawn large: on the shared cards (1080 x 1920)
 * or across the profile cover. This asks the CDN for the same picture at `size` px.
 * Any other URL comes back unchanged.
 */
const DEEZER_SIZE =
  /^(https:\/\/[^/]*dzcdn\.net\/images\/[a-z]+\/[0-9a-f]+\/)\d+x\d+(-[^/]+\.jpg)$/i;

export const DEEZER_LARGE = 1000;

export function deezerImageAtSize(url: string, size: number = DEEZER_LARGE): string;
export function deezerImageAtSize(url: string | null, size?: number): string | null;
export function deezerImageAtSize(url: string | null, size: number = DEEZER_LARGE) {
  if (!url) return url;
  const match = DEEZER_SIZE.exec(url.trim());
  return match ? `${match[1]}${size}x${size}${match[2]}` : url;
}
