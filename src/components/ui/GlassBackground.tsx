import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";

const GLOW_SOURCE = require("@/assets/images/glow.png");
const VIGNETTE_SOURCE = require("@/assets/images/feed-vignette.png");

/** Base colour of the vignette variant; screens that use it paint this behind it. */
export const VIGNETTE_BASE_COLOR = "#030504";

type GlassBackgroundProps = Readonly<{
  /** "glass" (default) is the green glass; "vignette" is the darker Feed background. */
  variant?: "glass" | "vignette";
}>;

/**
 * The redesign's backgrounds. "glass", used by the camera, is a deep green diagonal gradient
 * with two soft glows (top left and lower right) and a faint sheen. "vignette", used by the
 * Feed, is a near-black base with one soft green-grey light centred slightly above the middle.
 */
export function GlassBackground({ variant = "glass" }: GlassBackgroundProps) {
  if (variant === "vignette") {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.vignetteBase]}
      >
        <Image contentFit="fill" source={VIGNETTE_SOURCE} style={styles.vignetteLight} />
      </View>
    );
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <LinearGradient
        colors={["#192C26", "#101A17", "#122B23"]}
        end={{ x: 0.9, y: 1 }}
        locations={[0, 0.42, 1]}
        start={{ x: 0.1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <Image contentFit="contain" source={GLOW_SOURCE} style={styles.glowTop} />
      <Image contentFit="contain" source={GLOW_SOURCE} style={styles.glowBottom} />
      <LinearGradient
        colors={["rgba(202, 255, 241, 0.05)", "transparent", "rgba(0, 226, 169, 0.035)"]}
        end={{ x: 1, y: 0.8 }}
        locations={[0, 0.34, 1]}
        start={{ x: 0, y: 0.2 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  glowBottom: {
    height: 620,
    opacity: 0.32,
    position: "absolute",
    right: -330,
    top: "38%",
    width: 620
  },
  glowTop: {
    height: 520,
    left: -300,
    opacity: 0.2,
    position: "absolute",
    top: -300,
    width: 520
  },
  vignetteBase: {
    backgroundColor: VIGNETTE_BASE_COLOR
  },
  // Ellipse sized against a 390 x 844 pt screen (720 x 1040 pt, centred at 50% / 40%),
  // in percentages so it scales with any device.
  vignetteLight: {
    height: "123.2%",
    left: "-42.3%",
    position: "absolute",
    top: "-21.6%",
    width: "184.6%"
  }
});
