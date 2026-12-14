import { LinearGradient } from "expo-linear-gradient";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View } from "react-native";

import { useReduceMotion } from "@/hooks/useReduceMotion";
import { colors } from "@/theme";

import type { TrendTheme } from "../types";
import { templateHeight } from "./TrendTemplate";

/** A drag (or a flick) past this distance moves to the next theme. */
const SWIPE_DISTANCE = 40;
const SWIPE_VELOCITY = 0.35;
/** Distance between two cards, as a fraction of the card's width. The side cards peek in. */
const STEP = 0.56;
const SIDE_SCALE = 0.84;
/** How dark the side cards get. */
const SIDE_DIM = 0.6;
/** Past the first and last theme the row follows the finger at this rate. */
const EDGE_RESISTANCE = 0.3;

type TrendThemeCarouselProps = Readonly<{
  onChange: (theme: TrendTheme) => void;
  /** Draws the card in a theme at a width. */
  renderCard: (theme: TrendTheme, width: number) => ReactNode;
  theme: TrendTheme;
  themes: readonly TrendTheme[];
  width: number;
}>;

/**
 * The card in its themes, side by side. Every theme stays drawn the whole time and the row
 * only slides, following the finger, so no picture is loaded again while choosing (that
 * reload made the old flipping card flicker). A light sweeps across the card as it settles.
 * Reduce Motion jumps straight to the chosen theme.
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
  const index = Math.max(0, themes.indexOf(theme));
  // Where the row is, in cards: 0 shows the first theme in the middle, 1 the second...
  const [position] = useState(() => new Animated.Value(index));
  const [gloss] = useState(() => new Animated.Value(0));
  const step = width * STEP;
  const height = templateHeight(width);

  // Slide to the theme whenever it changes (a dot, a swipe or the parent).
  useEffect(() => {
    position.stopAnimation();
    if (reduceMotion) {
      position.setValue(index);
      return;
    }
    gloss.setValue(0);
    Animated.spring(position, {
      damping: 20,
      mass: 0.9,
      stiffness: 190,
      toValue: index,
      useNativeDriver: true
    }).start(({ finished }) => {
      if (!finished) return;
      Animated.timing(gloss, {
        duration: 900,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
        toValue: 1,
        useNativeDriver: true
      }).start();
    });
  }, [gloss, index, position, reduceMotion]);

  const goTo = (next: number) => {
    const target = themes[Math.min(themes.length - 1, Math.max(0, next))];
    if (target && target !== theme) onChange(target);
    else
      Animated.spring(position, {
        damping: 20,
        stiffness: 190,
        toValue: index,
        useNativeDriver: true
      }).start();
  };

  const panHandlers = useSwipe({
    onMove: (dx) => {
      let next = index - dx / step;
      const last = themes.length - 1;
      if (next < 0) next *= EDGE_RESISTANCE;
      if (next > last) next = last + (next - last) * EDGE_RESISTANCE;
      position.setValue(next);
    },
    onRelease: (dx, vx) => {
      const delta =
        dx <= -SWIPE_DISTANCE || vx <= -SWIPE_VELOCITY
          ? 1
          : dx >= SWIPE_DISTANCE || vx >= SWIPE_VELOCITY
            ? -1
            : 0;
      goTo(index + delta);
    }
  });

  // The chosen card is drawn last, so it sits over the cards peeking in.
  const order = themes.map((option, optionIndex) => ({ option, optionIndex }));
  order.sort((a, b) => Math.abs(b.optionIndex - index) - Math.abs(a.optionIndex - index));

  return (
    <View style={styles.root}>
      <View {...panHandlers} style={[styles.stage, { height }]} testID="trend-theme-stage">
        {order.map(({ option, optionIndex }) => {
          const near = [optionIndex - 1, optionIndex, optionIndex + 1];
          const selected = optionIndex === index;
          return (
            <Animated.View
              accessibilityElementsHidden={!selected}
              importantForAccessibility={selected ? "auto" : "no-hide-descendants"}
              key={option}
              pointerEvents="none"
              style={[
                styles.card,
                {
                  height,
                  left: "50%",
                  marginLeft: -width / 2,
                  transform: [
                    {
                      translateX: position.interpolate({
                        inputRange: near,
                        outputRange: [step, 0, -step]
                      })
                    },
                    {
                      scale: position.interpolate({
                        extrapolate: "clamp",
                        inputRange: near,
                        outputRange: [SIDE_SCALE, 1, SIDE_SCALE]
                      })
                    }
                  ],
                  width
                }
              ]}
              testID={selected ? "trend-theme-card" : `trend-theme-card-${option}`}
            >
              {renderCard(option, width)}
              {/* Cards stay opaque (no text showing through another while sliding); the
                  side ones are dimmed by a veil instead. */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.veil,
                  {
                    opacity: position.interpolate({
                      extrapolate: "clamp",
                      inputRange: near,
                      outputRange: [SIDE_DIM, 0, SIDE_DIM]
                    })
                  }
                ]}
              />
              {selected ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.gloss,
                    {
                      opacity: gloss.interpolate({
                        inputRange: [0, 0.05, 0.95, 1],
                        outputRange: [0, 1, 1, 0]
                      }),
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
              ) : null}
            </Animated.View>
          );
        })}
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

type SwipeCallbacks = Readonly<{
  onMove: (dx: number) => void;
  onRelease: (dx: number, vx: number) => void;
}>;

/** Pan handlers made once; they call the latest callbacks. Vertical drags go to the scroll. */
function useSwipe(callbacks: SwipeCallbacks) {
  const latest = useLatest(callbacks);
  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, { dx, dy }) =>
          Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy),
        onPanResponderMove: (_, { dx }) => latest.current.onMove(dx),
        onPanResponderRelease: (_, { dx, vx }) => latest.current.onRelease(dx, vx),
        onPanResponderTerminate: () => latest.current.onRelease(0, 0),
        onPanResponderTerminationRequest: () => false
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

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    overflow: "hidden",
    position: "absolute",
    top: 0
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
  root: {
    alignItems: "center",
    alignSelf: "stretch",
    overflow: "hidden"
  },
  stage: {
    alignSelf: "stretch"
  },
  veil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#0B0B0C"
  }
});
