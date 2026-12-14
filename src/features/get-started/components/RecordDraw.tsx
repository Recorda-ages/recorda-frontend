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
/** Letters that fit around the label at the label font size. */
const LABEL_LETTERS = 34;

type RecordDrawProps = Readonly<{
  /** 0 to 1 over the spin; mapped to the disc's turns. */
  spin: Animated.Value;
  turns: number;
  /** 0 at rest, 1 once the needle is on the record. */
  arm: Animated.Value;
  /** 0 to 1: the green ring and glow when the trend lands. */
  glow: Animated.Value;
  /** 0 to 1, looping: one slow extra turn while the record rests. */
  idle?: Animated.Value;
  /** 0 to 1: the record arriving, tilted back in 3D, until it lies flat facing the screen. */
  entry?: Animated.Value;
  /** Printed around the label, turning with the record (the trend's name). */
  labelText?: string;
}>;

/**
 * The prototype's turntable: a grooved record with the green "recorda." label, a fixed
 * sheen and a tone arm that swings onto the record when it starts playing. Decorative.
 */
export function RecordDraw({ arm, entry, glow, idle, labelText, spin, turns }: RecordDrawProps) {
  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", `${Math.max(turns, 0) * 360}deg`]
  });
  const idleRotate = idle
    ? idle.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] })
    : "0deg";
  const armRotate = arm.interpolate({ inputRange: [0, 1], outputRange: ["-30deg", "-4deg"] });
  // Lies back (rotateX) and low while it arrives, then settles flat; the tilt is kept
  // slightly while it spins, so the record reads as an object with depth.
  const tilt = entry
    ? {
        opacity: entry.interpolate({
          extrapolate: "clamp",
          inputRange: [0, 0.4],
          outputRange: [0, 1]
        }),
        transform: [
          { perspective: 700 },
          { translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) },
          {
            rotateX: entry.interpolate({
              inputRange: [0, 1, 2],
              outputRange: ["62deg", "22deg", "0deg"]
            })
          },
          { scale: entry.interpolate({ inputRange: [0, 1, 2], outputRange: [0.82, 1, 1] }) }
        ]
      }
    : null;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.stage, tilt]}
      testID="record-draw"
    >
      <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glow }]} />
      <Animated.View style={[styles.disc, { transform: [{ rotate }, { rotate: idleRotate }] }]}>
        <Image source={GROOVES} style={StyleSheet.absoluteFill} />
        <View style={styles.labelRing}>
          <Image source={LABEL} style={styles.labelImage} />
          {labelText ? (
            <CircularText radius={LABEL_SIZE / 2 - 8} text={labelText} />
          ) : (
            <Text allowFontScaling={false} style={styles.wordmark}>
              {WORDMARK}
            </Text>
          )}
          <View style={styles.hole} />
        </View>
      </Animated.View>
      <Image pointerEvents="none" source={SHEEN} style={styles.sheen} />
      <Animated.View style={[styles.arm, { transform: [{ rotate: armRotate }] }]}>
        <View style={styles.armPivot} />
        <View style={styles.armRod} />
        <View style={styles.armHead} />
      </Animated.View>
    </Animated.View>
  );
}

/** Text set around a circle, one letter at a time, starting at the top. */
function CircularText({ radius, text }: Readonly<{ radius: number; text: string }>) {
  // Uppercase with a separator, repeated to wrap the label once; a long name is cut.
  const name = text.toUpperCase();
  const unit =
    name.length + 3 > LABEL_LETTERS ? `${name.slice(0, LABEL_LETTERS - 4)}… · ` : `${name} · `;
  const letters = unit.repeat(Math.max(1, Math.floor(LABEL_LETTERS / unit.length))).split("");
  const step = 360 / letters.length;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="record-label-text">
      {letters.map((letter, index) => (
        <Text
          allowFontScaling={false}
          key={index}
          style={[
            styles.labelLetter,
            {
              transform: [{ rotate: `${index * step}deg` }, { translateY: -radius }]
            }
          ]}
        >
          {letter}
        </Text>
      ))}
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
  labelLetter: {
    color: "#00140F",
    fontFamily: fontFamily.display.bold,
    fontSize: 7.5,
    height: 10,
    left: LABEL_SIZE / 2 - 4,
    lineHeight: 10,
    position: "absolute",
    textAlign: "center",
    top: LABEL_SIZE / 2 - 5,
    width: 8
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
