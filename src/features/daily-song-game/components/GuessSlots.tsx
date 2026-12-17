import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

import type { Guess, GuessResult } from "../types";
import { MAX_ATTEMPTS } from "../utils/result";

export const RESULT_COLOR: Record<GuessResult, string> = {
  artist: "#E8C35A",
  correct: colors.primary[500],
  skip: "#5c5c5c",
  wrong: "#E5546F"
};

type GuessSlotsProps = Readonly<{
  clipSeconds: readonly number[];
  /** The guess that just came in: it slides into its line. */
  freshIndex: number | null;
  guesses: readonly Guess[];
  reduceMotion: boolean;
}>;

/**
 * Six lines, one per attempt, each with a thin rule in the result's colour. The text says
 * the rest: a miss stays grey, and on "right artist" only the artist turns yellow.
 */
export function GuessSlots({ clipSeconds, freshIndex, guesses, reduceMotion }: GuessSlotsProps) {
  const [shake] = useState(() => new Animated.Value(0));
  const fresh = freshIndex === null ? null : guesses[freshIndex];

  // A miss gives the list a short jolt, like a needle skipping.
  useEffect(() => {
    if (reduceMotion || fresh?.result !== "wrong") return;
    shake.setValue(0);
    const jolt = Animated.sequence([
      Animated.delay(200),
      Animated.timing(shake, {
        duration: 220,
        easing: Easing.linear,
        toValue: 1,
        useNativeDriver: true
      })
    ]);
    jolt.start();
    return () => jolt.stop();
  }, [fresh, reduceMotion, shake]);

  const translateX = shake.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, -4, 3, -2, 0]
  });

  return (
    <Animated.View style={{ transform: [{ translateX }] }}>
      {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
        const guess = guesses[index];
        if (!guess) {
          return (
            <View key={index} style={styles.line} testID={`daily-song-slot-${index}`}>
              <View style={[styles.rule, styles.ruleEmpty]} />
              <AppText style={styles.ghost}>{String(index + 1)}</AppText>
            </View>
          );
        }
        return (
          <GuessLine
            animate={!reduceMotion && index === freshIndex}
            guess={guess}
            key={index}
            seconds={clipSeconds[index] ?? 0}
            testID={`daily-song-slot-${index}`}
          />
        );
      })}
    </Animated.View>
  );
}

type GuessLineProps = Readonly<{
  animate: boolean;
  guess: Guess;
  seconds: number;
  testID: string;
}>;

function GuessLine({ animate, guess, seconds, testID }: GuessLineProps) {
  const { t } = useTranslation();
  const [enter] = useState(() => new Animated.Value(animate ? 0 : 1));

  useEffect(() => {
    if (!animate) return;
    const run = Animated.spring(enter, {
      damping: 16,
      stiffness: 180,
      toValue: 1,
      useNativeDriver: true
    });
    run.start();
    return () => run.stop();
  }, [animate, enter]);

  const result = t(`dailySong.result.${guess.result}`);
  const label = guess.track
    ? t("dailySong.slotA11y", { artist: guess.track.artist, result, title: guess.track.title })
    : result;

  let content = <AppText style={styles.muted}>{result}</AppText>;
  if (guess.track) {
    const { artist, title } = guess.track;
    if (guess.result === "correct") {
      content = (
        <AppText numberOfLines={1} style={styles.copy}>
          <AppText style={styles.strong}>{title}</AppText>
          <AppText style={styles.soft}>{` · ${artist}`}</AppText>
        </AppText>
      );
    } else if (guess.result === "artist") {
      content = (
        <AppText numberOfLines={1} style={styles.copy}>
          <AppText style={styles.muted}>{`${title} · `}</AppText>
          <AppText style={styles.rightArtist}>{artist}</AppText>
        </AppText>
      );
    } else {
      content = (
        <AppText numberOfLines={1} style={[styles.copy, styles.muted]}>
          {`${title} · ${artist}`}
        </AppText>
      );
    }
  }

  return (
    <Animated.View
      accessibilityLabel={label}
      accessible
      style={[
        styles.line,
        {
          opacity: enter,
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }
          ]
        }
      ]}
      testID={testID}
    >
      <View
        style={[styles.rule, { backgroundColor: RESULT_COLOR[guess.result] }]}
        testID={`${testID}-${guess.result}`}
      />
      <View style={styles.copyWrap}>{content}</View>
      <AppText style={styles.seconds}>{`${seconds}s`}</AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  copy: { fontSize: 14 },
  copyWrap: { flex: 1 },
  ghost: { color: "#3a3a3a", fontFamily: fontFamily.primary.semiBold, fontSize: 13 },
  line: {
    alignItems: "center",
    borderBottomColor: "rgba(255,255,255,0.06)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    height: 42
  },
  muted: { color: "#8d8d8d", fontFamily: fontFamily.primary.regular, fontSize: 14 },
  rightArtist: { color: "#E8C35A", fontFamily: fontFamily.primary.semiBold },
  rule: { borderRadius: 2, height: 22, width: 3 },
  ruleEmpty: { backgroundColor: "rgba(255,255,255,0.06)" },
  seconds: { color: "#6a6a6a", fontFamily: fontFamily.primary.semiBold, fontSize: 11 },
  soft: { color: colors.neutrals[300], fontFamily: fontFamily.primary.regular },
  strong: { color: "#FFFFFF", fontFamily: fontFamily.primary.semiBold }
});
