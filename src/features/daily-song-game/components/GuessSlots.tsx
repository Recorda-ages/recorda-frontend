import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { colors, fontFamily, withOpacity } from "@/theme";

import type { Guess, GuessResult } from "../types";
import { MAX_ATTEMPTS } from "../utils/result";

const RED = "#FF5C7F";
const YELLOW = "#E8C35A";
const STRIKE = Easing.bezier(0.7, 0, 0.3, 1);

const ICON: Record<GuessResult, string> = {
  artist: "exclamation-thick",
  correct: "check-bold",
  skip: "chevron-double-right",
  wrong: "close-thick"
};

const TINT: Record<GuessResult, string> = {
  artist: YELLOW,
  correct: colors.primary[500],
  skip: colors.neutrals[400],
  wrong: RED
};

type GuessSlotsProps = Readonly<{
  /** The guess that just came in: it gets the strike, the shake or the stamp. */
  freshIndex: number | null;
  guesses: readonly Guess[];
  reduceMotion: boolean;
}>;

/** Six lines, one per attempt, filled in order; the empty ones are dashed. */
export function GuessSlots({ freshIndex, guesses, reduceMotion }: GuessSlotsProps) {
  const [shake] = useState(() => new Animated.Value(0));
  const fresh = freshIndex === null ? null : guesses[freshIndex];

  // A miss: once the strike is drawn, the lines jolt like a skipping needle.
  useEffect(() => {
    if (reduceMotion || fresh?.result !== "wrong") return;
    shake.setValue(0);
    const jolt = Animated.sequence([
      Animated.delay(260),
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
    inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
    outputRange: [0, -6, 5, -3, 2, 0]
  });

  return (
    <Animated.View style={[styles.list, { transform: [{ translateX }] }]}>
      {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
        const guess = guesses[index];
        if (!guess) {
          return <View key={index} style={styles.empty} testID={`daily-song-slot-${index}`} />;
        }
        return (
          <GuessLine
            animate={!reduceMotion && index === freshIndex}
            guess={guess}
            key={index}
            testID={`daily-song-slot-${index}`}
          />
        );
      })}
    </Animated.View>
  );
}

type GuessLineProps = Readonly<{ animate: boolean; guess: Guess; testID: string }>;

function GuessLine({ animate, guess, testID }: GuessLineProps) {
  const { t } = useTranslation();
  const [enter] = useState(() => new Animated.Value(animate ? 0 : 1));
  const [strike] = useState(() => new Animated.Value(animate ? 0 : 1));
  const [stamp] = useState(() => new Animated.Value(animate ? 0 : 1));
  const tint = TINT[guess.result];

  useEffect(() => {
    if (!animate) return;
    const run = Animated.sequence([
      Animated.spring(enter, { damping: 15, stiffness: 170, toValue: 1, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(strike, {
          duration: 260,
          easing: STRIKE,
          toValue: 1,
          useNativeDriver: true
        }),
        Animated.spring(stamp, { damping: 9, stiffness: 260, toValue: 1, useNativeDriver: true })
      ])
    ]);
    run.start();
    return () => run.stop();
  }, [animate, enter, stamp, strike]);

  const label = guess.track
    ? t("dailySong.slotA11y", {
        artist: guess.track.artist,
        result: t(`dailySong.result.${guess.result}`),
        title: guess.track.title
      })
    : t("dailySong.result.skip");

  return (
    <Animated.View
      accessibilityLabel={label}
      style={[
        styles.line,
        { backgroundColor: withOpacity(tint, 0.1), borderColor: withOpacity(tint, 0.45) },
        {
          opacity: enter,
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }
          ]
        }
      ]}
      testID={testID}
    >
      <View style={[styles.badge, { backgroundColor: tint }]}>
        <Icon color={colors.neutrals[900]} size={12} source={ICON[guess.result]} />
      </View>
      {guess.track ? (
        <AppText numberOfLines={1} style={styles.copy}>
          <AppText style={styles.title}>{guess.track.title}</AppText>
          <AppText style={styles.artist}>{` · ${guess.track.artist}`}</AppText>
        </AppText>
      ) : (
        <AppText style={[styles.copy, styles.skipped]}>{t("dailySong.result.skip")}</AppText>
      )}
      {guess.result === "wrong" ? (
        <Animated.View
          style={[
            styles.strike,
            {
              transform: [
                { translateX: strike.interpolate({ inputRange: [0, 1], outputRange: [-140, 0] }) },
                { scaleX: strike }
              ]
            }
          ]}
          testID={`${testID}-strike`}
        />
      ) : null}
      {guess.result === "artist" ? (
        <Animated.View
          style={[
            styles.stamp,
            {
              opacity: stamp,
              transform: [
                { rotate: "-6deg" },
                { scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }
              ]
            }
          ]}
          testID={`${testID}-stamp`}
        >
          <AppText style={styles.stampText}>{t("dailySong.result.artist")}</AppText>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  artist: { color: colors.neutrals[300], fontFamily: fontFamily.primary.regular },
  badge: {
    alignItems: "center",
    borderRadius: 10,
    height: 20,
    justifyContent: "center",
    width: 20
  },
  copy: { flex: 1, fontSize: 13 },
  empty: {
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 12,
    borderStyle: "dashed",
    borderWidth: 1,
    height: 36
  },
  line: {
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    height: 36,
    overflow: "hidden",
    paddingHorizontal: 10
  },
  list: { gap: 6 },
  skipped: { color: colors.neutrals[300], fontFamily: fontFamily.primary.semiBold },
  stamp: {
    borderColor: YELLOW,
    borderRadius: 6,
    borderWidth: 1.5,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  stampText: {
    color: YELLOW,
    fontFamily: fontFamily.primary.bold,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase"
  },
  strike: {
    backgroundColor: RED,
    height: 2,
    left: 36,
    position: "absolute",
    right: 10,
    top: 17
  },
  title: { color: "#FFFFFF", fontFamily: fontFamily.primary.semiBold }
});
