import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

/** The full length of the clip the bar stands for, in seconds. */
export const TIMELINE_SECONDS = 16;
const GROW_EASING = Easing.bezier(0.16, 1, 0.3, 1);
const LABEL_WIDTH = 28;
const PAPER = "#EDE6D6";

type TimelineBarProps = Readonly<{
  clipSeconds: readonly number[];
  /** Seconds played of the current clip, animated while it plays. */
  progress: Animated.Value;
  reduceMotion: boolean;
  unlockedSeconds: number;
}>;

/**
 * The 16 s of the clip as one bar cut at each unlock: what is open in cream (it grows
 * after a skip or a miss), what has played in green, and the cut times underneath.
 */
export function TimelineBar({
  clipSeconds,
  progress,
  reduceMotion,
  unlockedSeconds
}: TimelineBarProps) {
  const [unlocked] = useState(() => new Animated.Value(unlockedSeconds));

  useEffect(() => {
    if (reduceMotion) {
      unlocked.setValue(unlockedSeconds);
      return;
    }
    const grow = Animated.timing(unlocked, {
      duration: 700,
      easing: GROW_EASING,
      toValue: unlockedSeconds,
      useNativeDriver: true
    });
    grow.start();
    return () => grow.stop();
  }, [reduceMotion, unlocked, unlockedSeconds]);

  const scale = (value: Animated.Value) =>
    value.interpolate({
      extrapolate: "clamp",
      inputRange: [0, TIMELINE_SECONDS],
      outputRange: [0, 1]
    });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="daily-song-timeline"
    >
      <View style={styles.bar}>
        <Animated.View
          style={[styles.fill, styles.open, { transform: [{ scaleX: scale(unlocked) }] }]}
        />
        <Animated.View
          style={[styles.fill, styles.played, { transform: [{ scaleX: scale(progress) }] }]}
        />
        {clipSeconds.slice(0, -1).map((seconds) => (
          <View
            key={seconds}
            style={[styles.cut, { left: `${(seconds / TIMELINE_SECONDS) * 100}%` }]}
          />
        ))}
      </View>
      <View style={styles.labels}>
        {clipSeconds.map((seconds) => {
          const last = seconds >= TIMELINE_SECONDS;
          return (
            <AppText
              key={seconds}
              style={[
                styles.label,
                seconds <= unlockedSeconds && styles.labelOpen,
                last ? styles.labelLast : { left: `${(seconds / TIMELINE_SECONDS) * 100}%` }
              ]}
            >
              {`${seconds}s`}
            </AppText>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 5,
    height: 10,
    overflow: "hidden"
  },
  cut: {
    backgroundColor: "#0B0C0C",
    bottom: 0,
    marginLeft: -1,
    position: "absolute",
    top: 0,
    width: 2
  },
  fill: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
    transformOrigin: "left"
  },
  label: {
    color: "#5f5f5f",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 10,
    marginLeft: -LABEL_WIDTH / 2,
    position: "absolute",
    textAlign: "center",
    width: LABEL_WIDTH
  },
  labelLast: { marginLeft: 0, right: 0, textAlign: "right" },
  labelOpen: { color: "#D9D3C4" },
  labels: { height: 16, marginTop: 6 },
  open: { backgroundColor: PAPER },
  played: { backgroundColor: colors.primary[500] }
});
