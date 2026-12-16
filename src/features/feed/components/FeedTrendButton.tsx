import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { baseColors, colors, fontFamily, withOpacity } from "@/theme";

const HEIGHT = 32;
/** The left side of the top bar ends where the centered tabs start (~118 pt on a 390 pt phone). */
const MAX_WIDTH = 108;

type FeedTrendButtonProps = Readonly<{
  /** Whether this user already posted their card for the trend of the week. */
  answered: boolean;
  onPress: () => void;
  title: string;
}>;

/**
 * The trend of the week, one tap away from the Feed. Until it is made it is a green
 * "Fazer trend" with a small record turning and a pulse, so it is seen at once; after that
 * it calms down to "Trend" and opens the trend's page.
 */
export function FeedTrendButton({ answered, onPress, title }: FeedTrendButtonProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [spin] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  const animate = !answered && !reduceMotion;

  useEffect(() => {
    if (!animate) {
      spin.setValue(0);
      pulse.setValue(0);
      return;
    }
    const turning = Animated.loop(
      Animated.timing(spin, {
        duration: 3600,
        easing: Easing.linear,
        toValue: 1,
        useNativeDriver: true
      })
    );
    const pulsing = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          duration: 1400,
          easing: Easing.out(Easing.quad),
          toValue: 1,
          useNativeDriver: true
        }),
        Animated.delay(900)
      ])
    );
    turning.start();
    pulsing.start();
    return () => {
      turning.stop();
      pulsing.stop();
    };
  }, [animate, pulse, spin]);

  return (
    <Pressable
      accessibilityHint={t(answered ? "feed.trendButton.seeHint" : "feed.trendButton.makeHint")}
      accessibilityLabel={t("feed.trendButton.a11y", { title })}
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        answered ? styles.calm : styles.call,
        pressed && styles.pressed
      ]}
      testID="feed-trend-button"
    >
      {animate ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulse,
            {
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
              transform: [
                { scaleX: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
                { scaleY: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }
              ]
            }
          ]}
          testID="feed-trend-pulse"
        />
      ) : null}
      <Animated.View
        style={{
          transform: [
            { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }
          ]
        }}
      >
        <Icon color={answered ? colors.primary[400] : baseColors.black} size={14} source="album" />
      </Animated.View>
      <AppText
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        style={[styles.label, answered ? styles.labelCalm : styles.labelCall]}
      >
        {t(answered ? "feed.trendButton.see" : "feed.trendButton.make")}
      </AppText>
      {answered ? null : <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: HEIGHT / 2,
    flexDirection: "row",
    gap: 5,
    height: HEIGHT,
    maxWidth: MAX_WIDTH,
    paddingHorizontal: 9
  },
  calm: {
    backgroundColor: withOpacity(baseColors.white, 0.06),
    borderColor: withOpacity(colors.primary[500], 0.35),
    borderWidth: 1
  },
  call: {
    backgroundColor: colors.primary[500],
    shadowColor: colors.primary[500],
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 10
  },
  dot: {
    backgroundColor: baseColors.white,
    borderColor: colors.primary[500],
    borderRadius: 5,
    borderWidth: 2,
    height: 10,
    position: "absolute",
    right: -2,
    top: -2,
    width: 10
  },
  label: {
    flexShrink: 1,
    fontFamily: fontFamily.primary.bold,
    fontSize: 11.5
  },
  labelCalm: {
    color: colors.neutrals[100]
  },
  labelCall: {
    color: baseColors.black
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }]
  },
  pulse: {
    ...StyleSheet.absoluteFill,
    borderColor: colors.primary[400],
    borderRadius: HEIGHT / 2,
    borderWidth: 2
  }
});
