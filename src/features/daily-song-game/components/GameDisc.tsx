import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

import { RING_SECONDS, TimeRing } from "./TimeRing";

const GROOVES = require("../../get-started/assets/disc-grooves.png");
const SHEEN = require("../../get-started/assets/disc-sheen.png");

export const GAME_DISC_SIZE = 264;
const DISC = 196;
const LABEL = 76;
const TURN_MS = 1800;
const STOP_MS = 1900;
const SPRING = { damping: 14, mass: 1, stiffness: 160, useNativeDriver: true } as const;

type GameDiscProps = Readonly<{
  clipSeconds: readonly number[];
  /** The album cover once the game is over: the label turns and shows it. */
  coverUrl: string | null;
  gameNumber: number;
  playing: boolean;
  progress: Animated.Value;
  reduceMotion: boolean;
  revealed: boolean;
  unlockedSeconds: number;
}>;

/**
 * Today's record: it spins while the clip plays, the tone arm drops on and moves in, and
 * the time ring around it shows what is open. On the reveal it slows to a stop and the
 * label flips to the cover. Decorative; the screen announces the state in text.
 */
export function GameDisc({
  clipSeconds,
  coverUrl,
  gameNumber,
  playing,
  progress,
  reduceMotion,
  revealed,
  unlockedSeconds
}: GameDiscProps) {
  const [spin] = useState(() => new Animated.Value(0));
  const [arm] = useState(() => new Animated.Value(0));
  const [flip] = useState(() => new Animated.Value(revealed ? 1 : 0));
  const [flipped, setFlipped] = useState(false);
  // Without motion the cover is just there; otherwise it appears once the label has closed.
  const showCover = revealed && (reduceMotion || flipped);

  // Spinning while the clip plays; a last slow turn to a stop on the reveal.
  useEffect(() => {
    if (reduceMotion) return;
    if (playing) {
      spin.setValue(0);
      const loop = Animated.loop(
        Animated.timing(spin, {
          duration: TURN_MS,
          easing: Easing.linear,
          toValue: 1,
          useNativeDriver: true
        })
      );
      loop.start();
      return () => loop.stop();
    }
    if (revealed) {
      spin.setValue(0);
      const stop = Animated.timing(spin, {
        duration: STOP_MS,
        easing: Easing.bezier(0.2, 0.6, 0.2, 1),
        toValue: 1,
        useNativeDriver: true
      });
      stop.start();
      return () => stop.stop();
    }
  }, [playing, reduceMotion, revealed, spin]);

  useEffect(() => {
    const toValue = playing ? 1 : 0;
    if (reduceMotion) {
      arm.setValue(toValue);
      return;
    }
    const drop = Animated.timing(arm, {
      duration: 520,
      easing: Easing.bezier(0.4, 0, 0.2, 1),
      toValue,
      useNativeDriver: true
    });
    drop.start();
    return () => drop.stop();
  }, [arm, playing, reduceMotion]);

  // The label closes, swaps to the cover and opens again.
  useEffect(() => {
    if (!revealed || reduceMotion) {
      flip.setValue(revealed ? 1 : 0);
      return;
    }
    const close = Animated.timing(flip, {
      delay: STOP_MS - 400,
      duration: 220,
      easing: Easing.in(Easing.quad),
      toValue: 0.5,
      useNativeDriver: true
    });
    close.start(({ finished }) => {
      if (!finished) return;
      setFlipped(true);
      Animated.spring(flip, { ...SPRING, toValue: 1 }).start();
    });
    return () => close.stop();
  }, [flip, reduceMotion, revealed]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  // Down on the record while playing, then moving inwards with the clip.
  const armRotate = Animated.add(
    arm.interpolate({ inputRange: [0, 1], outputRange: [-34, -14] }),
    progress.interpolate({
      extrapolate: "clamp",
      inputRange: [0, RING_SECONDS],
      outputRange: [0, 12]
    })
  ).interpolate({ inputRange: [-360, 360], outputRange: ["-360deg", "360deg"] });
  const labelScale = flip.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 1]
  });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.stage}
      testID="daily-song-disc"
    >
      {revealed ? null : (
        <TimeRing
          clipSeconds={clipSeconds}
          progress={progress}
          reduceMotion={reduceMotion}
          size={GAME_DISC_SIZE}
          unlockedSeconds={unlockedSeconds}
        />
      )}
      <Animated.View style={[styles.disc, { transform: [{ rotate }] }]}>
        <Image contentFit="cover" source={GROOVES} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.label, { transform: [{ scaleX: labelScale }] }]}>
          {showCover && coverUrl ? (
            <Image
              contentFit="cover"
              source={{ uri: coverUrl }}
              style={StyleSheet.absoluteFill}
              testID="daily-song-disc-cover"
            />
          ) : (
            <>
              <AppText style={styles.mark}>?</AppText>
              <AppText style={styles.number}>{`Nº ${gameNumber}`}</AppText>
            </>
          )}
        </Animated.View>
      </Animated.View>
      <Image contentFit="cover" source={SHEEN} style={styles.sheen} />
      {revealed ? null : (
        <Animated.View style={[styles.armPivot, { transform: [{ rotate: armRotate }] }]}>
          <View style={styles.armRod} />
          <View style={styles.armHead} />
          <View style={styles.armKnob} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  armHead: {
    backgroundColor: "#5d5d61",
    borderRadius: 3,
    height: 22,
    left: -4,
    position: "absolute",
    top: 132,
    width: 14
  },
  armKnob: {
    backgroundColor: "#d8d8dc",
    borderColor: "#8b8b90",
    borderRadius: 12,
    borderWidth: 2,
    height: 24,
    left: -9,
    position: "absolute",
    top: -12,
    width: 24
  },
  armPivot: {
    height: 0,
    position: "absolute",
    right: 22,
    top: 18,
    width: 6
  },
  armRod: {
    backgroundColor: "#c9c9ce",
    borderRadius: 3,
    height: 138,
    left: 0,
    position: "absolute",
    top: 0,
    width: 6
  },
  disc: {
    backgroundColor: "#0c0c0d",
    borderRadius: DISC / 2,
    height: DISC,
    left: (GAME_DISC_SIZE - DISC) / 2,
    overflow: "hidden",
    position: "absolute",
    top: (GAME_DISC_SIZE - DISC) / 2,
    width: DISC
  },
  label: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: LABEL / 2,
    height: LABEL,
    justifyContent: "center",
    left: (DISC - LABEL) / 2,
    overflow: "hidden",
    position: "absolute",
    top: (DISC - LABEL) / 2,
    width: LABEL
  },
  mark: {
    color: "#06231b",
    fontFamily: fontFamily.display.bold,
    fontSize: 30,
    lineHeight: 34,
    marginTop: -6
  },
  number: {
    bottom: 12,
    color: "#06231b",
    fontFamily: fontFamily.primary.bold,
    fontSize: 8,
    letterSpacing: 1,
    position: "absolute"
  },
  sheen: {
    borderRadius: DISC / 2,
    height: DISC,
    left: (GAME_DISC_SIZE - DISC) / 2,
    opacity: 0.6,
    position: "absolute",
    top: (GAME_DISC_SIZE - DISC) / 2,
    width: DISC
  },
  stage: { alignSelf: "center", height: GAME_DISC_SIZE, width: GAME_DISC_SIZE }
});
