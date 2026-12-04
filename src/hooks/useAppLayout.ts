import { createContext, useContext, useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { type EdgeInsets, useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * The device's own safe area. Screens inside the tabs see a bottom inset of 0 (the tab bar
 * covers that area), but layout that must match screens outside the tabs needs the real one.
 */
export const DeviceInsetsContext = createContext<EdgeInsets | null>(null);

export function useDeviceInsets(): EdgeInsets {
  const overridden = useSafeAreaInsets();
  return useContext(DeviceInsetsContext) ?? overridden;
}

/**
 * Shared measurements of the main layout, so screens that must line up (the Feed's media
 * and the camera frame) compute them the same way on every device.
 */

/** The floating tab bar: a pill over a transparent band at the bottom of the screen. */
export const TAB_BAR_PILL_HEIGHT = 58;
/** Space between the content above and the top of the pill. */
export const TAB_BAR_TOP_GAP = 12;
/** Distance from the pill to the bottom edge when the device has no home indicator. */
const TAB_BAR_MIN_BOTTOM_GAP = 12;

/** Top bar of the Feed and of the camera ("Para você · Seguindo" / "Novo recorda"). */
export const SCREEN_TOP_BAR_HEIGHT = 54;
/**
 * Row under that bar with today's theme, on the Feed and on the camera alike, so the camera
 * frame keeps lining up with the Feed's media. Only there when the day has a theme.
 */
export const THEME_ROW_HEIGHT = 40;

/**
 * Extra height above the media that a screen adds under its top bar (the theme row). The Feed
 * provides it to its cards, which size their media with `useMediaFrame`.
 */
export const MediaFrameExtraTopContext = createContext(0);
/** Author and compact song metadata shown immediately above the media. */
export const MEDIA_AUTHOR_HEIGHT = 54;
/** Under the media in the Feed: caption and comment preview. */
export const MEDIA_CAPTION_HEIGHT = 112;
/** Like, comment and share row under the caption. */
export const MEDIA_ACTIONS_HEIGHT = 44;
export const MEDIA_HORIZONTAL_MARGIN = 16;
export const MEDIA_RADIUS = 32;

export function tabBarBottomGap(insets: Pick<EdgeInsets, "bottom">) {
  // Sits a little into the home indicator area, as the system tab bars do.
  return insets.bottom > 0
    ? Math.max(insets.bottom - 6, TAB_BAR_MIN_BOTTOM_GAP)
    : TAB_BAR_MIN_BOTTOM_GAP;
}

/** Height of the band the floating tab bar covers at the bottom of the screen. */
export function tabBarBandHeight(insets: Pick<EdgeInsets, "bottom">) {
  return TAB_BAR_TOP_GAP + TAB_BAR_PILL_HEIGHT + tabBarBottomGap(insets);
}

export type MediaFrame = Readonly<{
  /** Height of one Feed page: everything between the top bar and the tab bar band. */
  pageHeight: number;
  /** Distance from the top of the screen to the media. */
  top: number;
  width: number;
  height: number;
  radius: number;
}>;

export function computeMediaFrame(
  window: Readonly<{ height: number; width: number }>,
  insets: Pick<EdgeInsets, "bottom" | "top">,
  extraTop = 0
): MediaFrame {
  const pageHeight =
    window.height - insets.top - SCREEN_TOP_BAR_HEIGHT - extraTop - tabBarBandHeight(insets);
  const height = Math.max(
    pageHeight - MEDIA_AUTHOR_HEIGHT - MEDIA_CAPTION_HEIGHT - MEDIA_ACTIONS_HEIGHT,
    180
  );

  return {
    height: Math.round(height),
    pageHeight: Math.round(pageHeight),
    radius: MEDIA_RADIUS,
    top: Math.round(insets.top + SCREEN_TOP_BAR_HEIGHT + extraTop + MEDIA_AUTHOR_HEIGHT),
    width: Math.round(window.width - MEDIA_HORIZONTAL_MARGIN * 2)
  };
}

/**
 * The rectangle a Recorda's media takes on screen. The Feed shows every post in it and the
 * camera frames the shot in the same one, so what is framed is exactly what is posted.
 */
export function useMediaFrame(extraTop?: number): MediaFrame {
  const window = useWindowDimensions();
  const insets = useDeviceInsets();
  const providedExtraTop = useContext(MediaFrameExtraTopContext);
  const offset = extraTop ?? providedExtraTop;

  return useMemo(
    () => computeMediaFrame(window, insets, offset),
    // Only these values change the frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [window.height, window.width, insets.top, insets.bottom, offset]
  );
}

export function useTabBarBandHeight() {
  const insets = useDeviceInsets();
  return tabBarBandHeight(insets);
}
