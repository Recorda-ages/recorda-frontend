/** Card styles the user picks from on the share screen. */
export type ShareCardStyleId = "blur" | "glow" | "disc";

/**
 * Limited background choices. "photo" (the recorda's own photo, blurred) only exists for the
 * blur style and "album" (the album cover, blurred) for the disc style; the four colors are
 * offered by every style.
 */
export type ShareCardBackgroundId = "photo" | "album" | "light" | "mint" | "teal" | "dark";

/** Design canvas in points. The preview scales it down; the export scales it to 1080×1920. */
export const CARD_BASE_W = 270;
export const CARD_BASE_H = 480;

export const SHARE_CARD_STYLES: ShareCardStyleId[] = ["blur", "glow", "disc"];

export const BACKGROUND_COLORS: Record<
  Exclude<ShareCardBackgroundId, "photo" | "album">,
  string
> = {
  dark: "#0B1512",
  light: "#ECE7DD",
  mint: "#5AD7AE",
  teal: "#00A07A"
};

const COLOR_BACKGROUNDS: ShareCardBackgroundId[] = ["light", "mint", "teal", "dark"];

export const STYLE_BACKGROUNDS: Record<ShareCardStyleId, ShareCardBackgroundId[]> = {
  blur: ["photo", ...COLOR_BACKGROUNDS],
  glow: COLOR_BACKGROUNDS,
  disc: ["album", ...COLOR_BACKGROUNDS]
};

export const DEFAULT_BACKGROUNDS: Record<ShareCardStyleId, ShareCardBackgroundId> = {
  blur: "photo",
  glow: "dark",
  disc: "album"
};

/** Width / height of the photo in each style; the export crops the photo to it. */
export const PHOTO_ASPECT: Record<ShareCardStyleId, number> = {
  blur: 4 / 5,
  glow: 3 / 4,
  disc: 3 / 4
};

/** Light backgrounds need dark text wherever text sits on the background itself. */
export function isLightBackground(background: ShareCardBackgroundId) {
  return background === "light" || background === "mint";
}
