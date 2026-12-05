import { type ReactNode, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type StyleProp,
  StyleSheet,
  type TextStyle,
  View,
  type ViewStyle
} from "react-native";

import { AppText } from "./Text";

type MarqueeTextProps = Readonly<{
  /** One line: a string, or text with nested styled parts. */
  children: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<TextStyle>;
  testID?: string;
}>;

/** Pause at each end before turning around, like Spotify's song titles. */
const EDGE_PAUSE_MS = 1500;
/** Scroll speed, in points per second: slow enough to read along. */
const SPEED = 30;

/**
 * One line of text that, only when it doesn't fit, scrolls back and forth to show the rest.
 * With Reduce Motion on it stays still, cut with "…" like any other line.
 */
export function MarqueeText({ children, containerStyle, style, testID }: MarqueeTextProps) {
  const [boxWidth, setBoxWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const reduceMotion = useReduceMotion();
  const [offset] = useState(() => new Animated.Value(0));
  const overflow = boxWidth > 0 ? Math.ceil(textWidth - boxWidth) : 0;
  const scrolls = overflow > 0 && !reduceMotion;

  useEffect(() => {
    offset.setValue(0);
    if (!scrolls) return;
    const duration = (overflow / SPEED) * 1000;
    const move = (toValue: number) =>
      Animated.timing(offset, {
        duration,
        easing: Easing.inOut(Easing.quad),
        toValue,
        useNativeDriver: true
      });
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(EDGE_PAUSE_MS),
        move(-overflow),
        Animated.delay(EDGE_PAUSE_MS),
        move(0)
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [offset, overflow, scrolls]);

  return (
    <View
      onLayout={(event) => setBoxWidth(event.nativeEvent.layout.width)}
      style={[styles.box, containerStyle]}
      testID={testID}
    >
      {scrolls ? (
        <Animated.View
          style={[styles.track, { transform: [{ translateX: offset }], width: textWidth }]}
        >
          <AppText numberOfLines={1} style={style}>
            {children}
          </AppText>
        </Animated.View>
      ) : (
        <AppText numberOfLines={1} style={style}>
          {children}
        </AppText>
      )}
      {/* The whole line at its natural width, only to know whether it fits. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.measure}
      >
        <AppText
          onLayout={(event) => setTextWidth(event.nativeEvent.layout.width)}
          style={[style, styles.measureText]}
          testID={testID ? `${testID}-measure` : undefined}
        >
          {children}
        </AppText>
      </View>
    </View>
  );
}

function useReduceMotion() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setEnabled(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setEnabled);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

const styles = StyleSheet.create({
  box: {
    flexShrink: 1,
    minWidth: 0,
    overflow: "hidden"
  },
  measure: {
    left: 0,
    opacity: 0,
    position: "absolute",
    top: 0,
    // Wide enough that the line never wraps while it is measured.
    width: 10_000
  },
  measureText: {
    alignSelf: "flex-start"
  },
  track: {
    flexDirection: "row"
  }
});
