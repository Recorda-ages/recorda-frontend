import { Image } from "expo-image";
import { Animated, StyleSheet, Text, View } from "react-native";

import { fontFamily } from "@/theme";

const GROOVES = require("../assets/disc-grooves.png");
const SHEEN = require("../assets/disc-sheen.png");
const LABEL = require("../assets/disc-label.png");

/** The wordmark printed on the label; a brand name, not copy to translate. */
const WORDMARK = "recorda.";

export const STAGE_SIZE = 272;
const DISC_INSET = 11;
const DISC_SIZE = STAGE_SIZE - DISC_INSET * 2;
const LABEL_SIZE = 92;
const ARM_HEIGHT = 168;

type RecordDrawProps = Readonly<{
  /** 0 to 1 over the spin; mapped to the disc's turns. */
  spin: Animated.Value;
  turns: number;
  /** 0 at rest, 1 once the needle is on the record. */
  arm: Animated.Value;
  /** 0 to 1: the green ring and glow when the trend lands. */
  glow: Animated.Value;
}>;

/**
 * The prototype's turntable: a grooved record with the green "recorda." label, a fixed
 * sheen and a tone arm that swings onto the record when it starts playing. Decorative.
 */
export function RecordDraw({ arm, glow, spin, turns }: RecordDrawProps) {
  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", `${Math.max(turns, 0) * 360}deg`]
  });
  const armRotate = arm.interpolate({ inputRange: [0, 1], outputRange: ["-30deg", "-4deg"] });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.stage}
      testID="record-draw"
    >
      <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glow }]} />
      <Animated.View style={[styles.disc, { transform: [{ rotate }] }]}>
        <Image source={GROOVES} style={StyleSheet.absoluteFill} />
        <View style={styles.labelRing}>
          <Image source={LABEL} style={styles.labelImage} />
          <Text allowFontScaling={false} style={styles.wordmark}>
            {WORDMARK}
          </Text>
          <View style={styles.hole} />
        </View>
      </Animated.View>
      <Image pointerEvents="none" source={SHEEN} style={styles.sheen} />
      <Animated.View style={[styles.arm, { transform: [{ rotate: armRotate }] }]}>
        <View style={styles.armPivot} />
        <View style={styles.armRod} />
        <View style={styles.armHead} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  arm: {
    height: ARM_HEIGHT,
    position: "absolute",
    right: -4,
    top: -6,
    transformOrigin: "50% 14px",
    width: 16
  },
  armHead: {
    backgroundColor: "#3A3A3A",
    borderRadius: 3,
    bottom: 0,
    boxShadow: "0 3px 8px rgba(0,0,0,0.5)",
    height: 24,
    left: 1,
    position: "absolute",
    width: 14
  },
  armPivot: {
    backgroundColor: "#2D2D2D",
    borderColor: "#3A3A3A",
    borderRadius: 14,
    borderWidth: 6,
    boxShadow: "0 4px 10px rgba(0,0,0,0.5)",
    height: 28,
    left: -6,
    position: "absolute",
    top: 0,
    width: 28,
    zIndex: 1
  },
  armRod: {
    backgroundColor: "#C4C4C4",
    borderRadius: 2,
    bottom: 20,
    left: 6,
    position: "absolute",
    top: 14,
    width: 4
  },
  disc: {
    borderRadius: DISC_SIZE / 2,
    boxShadow: "0 26px 50px rgba(0,0,0,0.65)",
    height: DISC_SIZE,
    left: DISC_INSET,
    overflow: "hidden",
    position: "absolute",
    top: DISC_INSET,
    width: DISC_SIZE
  },
  glow: {
    borderRadius: DISC_SIZE / 2,
    boxShadow: "0 0 0 7px rgba(0,226,169,0.14), 0 0 70px rgba(0,226,169,0.38)",
    height: DISC_SIZE,
    left: DISC_INSET,
    position: "absolute",
    top: DISC_INSET,
    width: DISC_SIZE
  },
  hole: {
    backgroundColor: "#0C0C0C",
    borderRadius: 5,
    height: 10,
    left: LABEL_SIZE / 2 - 5,
    position: "absolute",
    top: LABEL_SIZE / 2 - 5,
    width: 10
  },
  labelImage: {
    borderRadius: LABEL_SIZE / 2,
    height: LABEL_SIZE,
    width: LABEL_SIZE
  },
  labelRing: {
    alignItems: "center",
    borderRadius: LABEL_SIZE / 2,
    boxShadow: "0 0 0 3px #0E0E0E, 0 0 0 4px rgba(255,255,255,0.1)",
    height: LABEL_SIZE,
    justifyContent: "center",
    left: DISC_SIZE / 2 - LABEL_SIZE / 2,
    position: "absolute",
    top: DISC_SIZE / 2 - LABEL_SIZE / 2,
    width: LABEL_SIZE
  },
  sheen: {
    height: DISC_SIZE,
    left: DISC_INSET,
    position: "absolute",
    top: DISC_INSET,
    width: DISC_SIZE
  },
  stage: {
    height: STAGE_SIZE,
    marginBottom: 22,
    marginTop: 18,
    width: STAGE_SIZE
  },
  wordmark: {
    color: "#00140F",
    fontFamily: fontFamily.display.bold,
    fontSize: 15,
    fontStyle: "italic",
    left: 0,
    letterSpacing: -0.3,
    lineHeight: 18,
    position: "absolute",
    right: 0,
    textAlign: "center",
    // The prototype lifts the wordmark 17pt above the label's center.
    top: LABEL_SIZE / 2 - 17 - 9
  }
});
