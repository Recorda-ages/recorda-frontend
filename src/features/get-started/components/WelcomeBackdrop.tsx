import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet } from "react-native";

import { useWelcomeCovers } from "../hooks/useWelcomeCovers";
import { AlbumWall } from "./AlbumWall";

/** Background colour of the welcome-style screens, under the wall and its shade. */
export const WELCOME_BACKGROUND = "#0C0C0C";

type WelcomeBackdropProps = Readonly<{
  /** "welcome" fades lower; "form" fades higher so a sign-in form stays readable. */
  shade?: "form" | "welcome";
}>;

/**
 * The moving wall of album covers with its dark shade, shared by the welcome screen and
 * sign-in. Decorative only; the covers come from the same cached query on both screens.
 */
export function WelcomeBackdrop({ shade = "welcome" }: WelcomeBackdropProps) {
  const covers = useWelcomeCovers();

  return (
    <>
      <AlbumWall covers={covers} />
      <LinearGradient
        colors={["rgba(12,12,12,0.15)", "rgba(12,12,12,0.6)", WELCOME_BACKGROUND]}
        locations={shade === "form" ? [0, 0.26, 0.46] : [0, 0.38, 0.62]}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
    </>
  );
}
