import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";

const GLOW_SOURCE = require("@/assets/images/glow.png");

/**
 * The redesign's glass background, shared by the Feed and the camera: a deep green diagonal
 * gradient with two soft glows (top left and lower right) and a faint sheen.
 */
export function GlassBackground() {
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
  }
});
