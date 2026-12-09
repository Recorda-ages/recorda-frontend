import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

type EntranceOptions = Readonly<{ delay?: number; duration?: number; stagger?: number }>;

/**
 * Values going 0 to 1, one after the other, when a slide opens: its parts come in in
 * order. With Reduce Motion they start at 1.
 */
export function useEntrance(
  count: number,
  { delay = 0, duration = 500, stagger = 120 }: EntranceOptions = {}
) {
  const [values] = useState(() => new Map<number, Animated.Value>());
  const value = (index: number) => {
    let entry = values.get(index);
    if (!entry) {
      entry = new Animated.Value(0);
      values.set(index, entry);
    }
    return entry;
  };

  useEffect(() => {
    let cancelled = false;
    let animation: Animated.CompositeAnimation | undefined;
    const all = Array.from({ length: count }, (_, index) => value(index));
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        if (reduced) {
          all.forEach((entry) => entry.setValue(1));
          return;
        }
        animation = Animated.stagger(
          stagger,
          all.map((entry) =>
            Animated.timing(entry, {
              delay,
              duration,
              easing: Easing.out(Easing.cubic),
              toValue: 1,
              useNativeDriver: true
            })
          )
        );
        animation.start();
      });
    return () => {
      cancelled = true;
      animation?.stop();
    };
    // The map is stable; only the number of parts matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, delay, duration, stagger]);

  return value;
}

/** Rises a little and fades in. */
export function riseStyle(entry: Animated.Value, distance = 10) {
  return {
    opacity: entry,
    transform: [
      { translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }
    ]
  };
}

/** Slides in from the left, like a row being written on a tracklist. */
export function writeStyle(entry: Animated.Value) {
  return {
    opacity: entry,
    transform: [{ translateX: entry.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }]
  };
}
