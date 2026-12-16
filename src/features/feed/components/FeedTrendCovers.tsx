import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import type { CurrentTrend } from "@/features/trends/types";
import { useTrendSuggestions } from "@/features/trends/hooks/useTrendSuggestions";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { colors } from "@/theme";
import { deezerImageAtSize } from "@/utils/deezerImage";

const COVER = 26;
const FAN = [
  { left: 0, rotate: "-12deg" },
  { left: 10, rotate: "-2deg" },
  { left: 20, rotate: "9deg" }
] as const;

type FeedTrendCoversProps = Readonly<{
  onPress: () => void;
  trend: CurrentTrend;
}>;

/** Pictures for the fan: friends' answers first, then what is trending for the item type. */
function useFanImages(trend: CurrentTrend) {
  const fromFriends = trend.following_responses
    .flatMap((response) => response.items.map((item) => item.image_url))
    .filter(Boolean);
  const needMore = fromFriends.length < FAN.length;
  const itemType = trend.item_type === "MIXED" ? "ALBUM" : trend.item_type;
  const suggestions = useTrendSuggestions(itemType, needMore);
  const fromChart = (suggestions.data ?? []).map((pick) => pick.imageUrl);
  return [...new Set([...fromFriends, ...fromChart])]
    .filter((url): url is string => Boolean(url))
    .slice(0, FAN.length);
}

/**
 * The trend of the week in the Feed's top bar, mirroring the bell: three covers fanned out
 * and a green dot that pings. Shown only while the trend is still to be made; once it is
 * made it goes away until the next one.
 */
export function FeedTrendCovers({ onPress, trend }: FeedTrendCoversProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const images = useFanImages(trend);
  const [ping] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      ping.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(ping, {
          duration: 1500,
          easing: Easing.out(Easing.quad),
          toValue: 1,
          useNativeDriver: true
        }),
        Animated.delay(700)
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [ping, reduceMotion]);

  return (
    <Pressable
      accessibilityHint={t("feed.trendCovers.hint")}
      accessibilityLabel={t("feed.trendCovers.a11y", { title: trend.title })}
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      testID="feed-trend-covers"
    >
      {FAN.map((place, index) => {
        const url = images[index];
        return (
          <View
            key={index}
            style={[
              styles.cover,
              { left: place.left, transform: [{ rotate: place.rotate }], zIndex: index }
            ]}
          >
            {url ? (
              <Image
                contentFit="cover"
                source={deezerImageAtSize(url)}
                style={StyleSheet.absoluteFill}
              />
            ) : (
              <Icon color={colors.primary[300]} size={14} source="album" />
            )}
          </View>
        );
      })}
      <View pointerEvents="none" style={styles.dotWrap}>
        {reduceMotion ? null : (
          <Animated.View
            style={[
              styles.dotPing,
              {
                opacity: ping.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                transform: [
                  { scale: ping.interpolate({ inputRange: [0, 1], outputRange: [1, 2.4] }) }
                ]
              }
            ]}
            testID="feed-trend-covers-ping"
          />
        )}
        <View style={styles.dot} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 40,
    justifyContent: "center",
    width: 48
  },
  cover: {
    alignItems: "center",
    backgroundColor: "#1C1C1E",
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 6,
    borderWidth: 1,
    height: COVER,
    justifyContent: "center",
    overflow: "hidden",
    position: "absolute",
    shadowColor: "#000000",
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 5,
    top: 7,
    width: COVER
  },
  dot: {
    backgroundColor: colors.primary[500],
    borderColor: "#0B1F19",
    borderRadius: 6,
    borderWidth: 2,
    height: 12,
    width: 12
  },
  dotPing: {
    backgroundColor: colors.primary[500],
    borderRadius: 6,
    height: 12,
    position: "absolute",
    width: 12
  },
  dotWrap: {
    alignItems: "center",
    height: 12,
    justifyContent: "center",
    position: "absolute",
    right: 0,
    top: 2,
    width: 12,
    zIndex: 5
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }]
  }
});
