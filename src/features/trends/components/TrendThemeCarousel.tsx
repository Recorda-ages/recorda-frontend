import { LinearGradient } from "expo-linear-gradient";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View } from "react-native";

import { useReduceMotion } from "@/hooks/useReduceMotion";
import { colors } from "@/theme";

import type { TrendTheme } from "../types";

/** A swipe longer than this turns the card to the next theme. */
const SWIPE_DISTANCE = 40;
/** How far the side cards peek in, as a fraction of their width. */
const PEEK = 0.22;
const PEEK_SCALE = 0.8;

type TrendThemeCarouselProps = Readonly<{
  onChange: (theme: TrendTheme) => void;
  /** Draws the card in a theme at a width. */
  renderCard: (theme: TrendTheme, width: number) => ReactNode;
  theme: TrendTheme;
  themes: readonly TrendTheme[];
  width: number;
}>;

/**
 * The card in its themes, side by side: swiping (or a dot) turns the card over to the next
 * theme, and a light sweeps across it as it settles. Reduce Motion swaps without turning.
 */
export function TrendThemeCarousel({
  onChange,
  renderCard,
  theme,
  themes,
  width
}: TrendThemeCarouselProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [flip] = useState(() => new Animated.Value(0));
  const [gloss] = useState(() => new Animated.Value(0));
  // The theme on the card: it follows `theme` once the card has turned half way.
  const [shown, setShown] = useState(theme);
  const index = Math.max(0, themes.indexOf(theme));
  const turning = useRef(false);

  useEffect(() => {
    if (!turning.current) setShown(theme);
  }, [theme]);

  const goTo = (next: number) => {
    const target = themes[next];
    if (!target || next === index || turning.current) return;
    // The choice counts at once; the turn is only what it looks like.
    onChange(target);
    if (reduceMotion) return;
    turning.current = true;
    const direction = next > index ? 1 : -1;
    Animated.timing(flip, {
      duration: 200,
      easing: Easing.in(Easing.quad),
      toValue: direction,
      useNativeDriver: true
    }).start(() => {
      setShown(target);
      flip.setValue(-direction);
      gloss.setValue(0);
      Animated.parallel([
        Animated.spring(flip, { damping: 14, stiffness: 160, toValue: 0, useNativeDriver: true }),
        Animated.timing(gloss, {
          duration: 900,
          easing: Easing.bezier(0.4, 0, 0.2, 1),
          toValue: 1,
          useNativeDriver: true
        })
      ]).start(() => {
        turning.current = false;
        setShown(target);
      });
    });
  };

  const panHandlers = useSwipe((delta) => goTo(index + delta));

  const peekWidth = width * PEEK_SCALE;
  const previous = themes[index - 1];
  const next = themes[index + 1];

  return (
    <View style={styles.root}>
      <View {...panHandlers} style={[styles.stage, { width: width + peekWidth * PEEK * 2 }]}>
        {previous ? (
          <Peek side="left" width={peekWidth}>
            {renderCard(previous, peekWidth)}
          </Peek>
        ) : null}
        {next ? (
          <Peek side="right" width={peekWidth}>
            {renderCard(next, peekWidth)}
          </Peek>
        ) : null}
        <Animated.View
          style={[
            styles.card,
            {
              opacity: flip.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.4, 1, 0.4] }),
              transform: [
                { perspective: 900 },
                { translateX: flip.interpolate({ inputRange: [-1, 1], outputRange: [60, -60] }) },
                {
                  rotateY: flip.interpolate({
                    inputRange: [-1, 1],
                    outputRange: ["-55deg", "55deg"]
                  })
                },
                {
                  scale: flip.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.92, 1, 0.92] })
                }
              ]
            }
          ]}
          testID="trend-theme-card"
        >
          {renderCard(shown, width)}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.gloss,
              {
                transform: [
                  {
                    translateX: gloss.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-width * 1.4, width * 1.4]
                    })
                  }
                ]
              }
            ]}
          >
            <LinearGradient
              colors={["transparent", "rgba(255,255,255,0.22)", "transparent"]}
              end={{ x: 1, y: 0.4 }}
              locations={[0.42, 0.5, 0.58]}
              start={{ x: 0, y: 0.6 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </Animated.View>
      </View>
      <View style={styles.dots}>
        {themes.map((option, optionIndex) => {
          const selected = option === theme;
          return (
            <Pressable
              accessibilityLabel={t(`trends.themes.${option}`)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={10}
              key={option}
              onPress={() => goTo(optionIndex)}
              style={styles.dotHit}
              testID={`trend-theme-${option}`}
            >
              <View style={[styles.dot, selected && styles.dotSelected]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Swipe handlers made once; they call the latest `onSwipe` with +1 (left) or -1 (right). */
function useSwipe(onSwipe: (delta: number) => void) {
  const latest = useLatest(onSwipe);
  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, { dx, dy }) =>
          Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy),
        onPanResponderRelease: (_, { dx }) => {
          if (Math.abs(dx) >= SWIPE_DISTANCE) latest.current(dx < 0 ? 1 : -1);
        }
      }).panHandlers,
    [latest]
  );
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

function Peek({
  children,
  side,
  width
}: Readonly<{ children: ReactNode; side: "left" | "right"; width: number }>) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.peek, side === "left" ? { left: 0 } : { right: 0 }, { width }]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    overflow: "hidden"
  },
  dot: {
    backgroundColor: "#3E3E3E",
    borderRadius: 3,
    height: 6,
    width: 6
  },
  dotHit: {
    alignItems: "center",
    height: 16,
    justifyContent: "center",
    width: 16
  },
  dotSelected: {
    backgroundColor: colors.primary[400],
    width: 18
  },
  dots: {
    flexDirection: "row",
    gap: 4,
    justifyContent: "center",
    marginTop: 14
  },
  gloss: {
    bottom: "-30%",
    left: "-30%",
    position: "absolute",
    right: "-30%",
    top: "-30%"
  },
  peek: {
    borderRadius: 16,
    opacity: 0.45,
    overflow: "hidden",
    position: "absolute",
    top: "10%",
    transform: [{ scale: 0.95 }]
  },
  root: {
    alignItems: "center",
    alignSelf: "stretch",
    overflow: "hidden"
  },
  stage: {
    alignItems: "center",
    justifyContent: "center"
  }
});
