import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

const DOTS = 96;
const DOT = 3;
/** The full length of the clip the ring stands for, in seconds. */
export const RING_SECONDS = 16;
const GROW_EASING = Easing.bezier(0.16, 1, 0.3, 1);

type TimeRingProps = Readonly<{
  clipSeconds: readonly number[];
  /** Seconds played of the current clip, animated while it plays. */
  progress: Animated.Value;
  reduceMotion: boolean;
  size: number;
  unlockedSeconds: number;
}>;

function point(fraction: number, radius: number, center: number) {
  const angle = fraction * Math.PI * 2 - Math.PI / 2;
  return { x: center + Math.cos(angle) * radius, y: center + Math.sin(angle) * radius };
}

/**
 * The 16 s timeline around the disc: fixed marks at each unlock, the unlocked part in
 * cream (it grows with a spring after a skip or a miss) and the played part in green.
 */
export function TimeRing({
  clipSeconds,
  progress,
  reduceMotion,
  size,
  unlockedSeconds
}: TimeRingProps) {
  const [unlocked] = useState(() => new Animated.Value(unlockedSeconds));
  const center = size / 2;
  const radius = center - 18;

  useEffect(() => {
    if (reduceMotion) {
      unlocked.setValue(unlockedSeconds);
      return;
    }
    const animation = Animated.timing(unlocked, {
      duration: 700,
      easing: GROW_EASING,
      toValue: unlockedSeconds,
      useNativeDriver: true
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, unlocked, unlockedSeconds]);

  const dots = useMemo(
    () =>
      Array.from({ length: DOTS }, (_, index) => {
        const fraction = (index + 0.5) / DOTS;
        const at = fraction * RING_SECONDS;
        // Lit once the value passes this dot; the short ramp keeps the edge soft.
        const lit = (value: Animated.Value) =>
          value.interpolate({
            extrapolate: "clamp",
            inputRange: [at - 0.12, at],
            outputRange: [0, 1]
          });
        return { at, index, lit, ...point(fraction, radius, center) };
      }),
    [center, radius]
  );

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { height: size, width: size }]}
      testID="daily-song-time-ring"
    >
      {dots.map((dot) => (
        <View key={dot.index} style={[styles.dot, { left: dot.x - DOT / 2, top: dot.y - DOT / 2 }]}>
          <Animated.View style={[styles.fill, styles.unlocked, { opacity: dot.lit(unlocked) }]} />
          <Animated.View style={[styles.fill, styles.played, { opacity: dot.lit(progress) }]} />
        </View>
      ))}
      {clipSeconds.map((seconds) => {
        const fraction = seconds / RING_SECONDS;
        const inner = point(fraction, radius - 7, center);
        const label = point(fraction === 1 ? 0 : fraction, radius + 12, center);
        const open = seconds <= unlockedSeconds;
        return (
          <View key={seconds}>
            <View
              style={[
                styles.mark,
                open && styles.markOpen,
                {
                  left: inner.x - 1,
                  top: inner.y - 4,
                  transform: [{ rotate: `${fraction * 360}deg` }]
                }
              ]}
            />
            {fraction === 1 ? null : (
              <AppText
                style={[
                  styles.markLabel,
                  open && styles.markLabelOpen,
                  {
                    left: label.x - 12,
                    top: label.y - 7
                  }
                ]}
              >
                {`${seconds}s`}
              </AppText>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: DOT / 2,
    height: DOT,
    overflow: "hidden",
    position: "absolute",
    width: DOT
  },
  fill: { borderRadius: DOT / 2, bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  mark: {
    backgroundColor: "rgba(255,255,255,0.28)",
    borderRadius: 1,
    height: 8,
    position: "absolute",
    width: 2
  },
  markLabel: {
    color: "rgba(255,255,255,0.4)",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 9,
    position: "absolute",
    textAlign: "center",
    width: 24
  },
  markLabelOpen: { color: "#EDE6D6" },
  markOpen: { backgroundColor: "#EDE6D6" },
  played: { backgroundColor: colors.primary[500] },
  unlocked: { backgroundColor: "#EDE6D6" }
});
