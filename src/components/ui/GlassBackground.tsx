import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

const VIGNETTE_SOURCE = require("@/assets/images/feed-vignette.png");

/** Base colour of the app background; screens that use it paint this behind it. */
export const VIGNETTE_BASE_COLOR = "#030504";

/**
 * The redesign's background, from the prototype: a near-black base with one soft green-grey
 * light centred slightly above the middle. Shared by the Feed, the camera, the trend screens
 * and every screen that used the earlier green glass gradient.
 */
export function GlassBackground() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.base]}
    >
      <Image contentFit="fill" source={VIGNETTE_SOURCE} style={styles.light} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: VIGNETTE_BASE_COLOR
  },
  // Ellipse sized against a 390 x 844 pt screen (720 x 1040 pt, centred at 50% / 40%),
  // in percentages so it scales with any device.
  light: {
    height: "123.2%",
    left: "-42.3%",
    position: "absolute",
    top: "-21.6%",
    width: "184.6%"
  }
});
