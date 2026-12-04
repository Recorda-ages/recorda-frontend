/** Card styles the user picks from on the share screen. */
export type ShareCardStyleId = "blur" | "glow" | "polaroid";

/**
 * Limited background choices. "photo" (the recorda's own photo, blurred) only exists for the
 * blur style; the four colors are offered by every style.
 */
export type ShareCardBackgroundId = "photo" | "light" | "mint" | "teal" | "dark";

/** Design canvas in points. The preview scales it down; the export scales it to 1080×1920. */
export const CARD_BASE_W = 270;
export const CARD_BASE_H = 480;

export const SHARE_CARD_STYLES: ShareCardStyleId[] = ["blur", "glow", "polaroid"];

export const BACKGROUND_COLORS: Record<Exclude<ShareCardBackgroundId, "photo">, string> = {
  dark: "#0B1512",
  light: "#ECE7DD",
  mint: "#5AD7AE",
  teal: "#00A07A"
};

const COLOR_BACKGROUNDS: ShareCardBackgroundId[] = ["light", "mint", "teal", "dark"];

export const STYLE_BACKGROUNDS: Record<ShareCardStyleId, ShareCardBackgroundId[]> = {
  blur: ["photo", ...COLOR_BACKGROUNDS],
  glow: COLOR_BACKGROUNDS,
  polaroid: COLOR_BACKGROUNDS
};

export const DEFAULT_BACKGROUNDS: Record<ShareCardStyleId, ShareCardBackgroundId> = {
  blur: "photo",
  glow: "dark",
  polaroid: "light"
};

/** Width / height of the photo in each style; the export crops the photo to it. */
export const PHOTO_ASPECT: Record<ShareCardStyleId, number> = {
  blur: 4 / 5,
  glow: 3 / 4,
  polaroid: 1
};

/** Light backgrounds need dark text wherever text sits on the background itself. */
export function isLightBackground(background: ShareCardBackgroundId) {
  return background === "light" || background === "mint";
}
