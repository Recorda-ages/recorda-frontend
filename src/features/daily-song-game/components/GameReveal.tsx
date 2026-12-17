import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Pressable, Share, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

import type { DailySongStats, DailySongToday } from "../types";
import { formatCountdown, MAX_ATTEMPTS, shareText } from "../utils/result";
import { RESULT_COLOR } from "./GuessSlots";

const COVER = 236;
const STAGGER_MS = 70;
const SPRING = { damping: 15, stiffness: 150, useNativeDriver: true } as const;

type GameRevealProps = Readonly<{
  reduceMotion: boolean;
  stats: DailySongStats | undefined;
  today: DailySongToday;
}>;

/**
 * The end of the day's game: the cover, the song, one rule per attempt, a sentence with
 * the score and sharing. No stamps: the song and the line of colours say it.
 */
export function GameReveal({ reduceMotion, stats, today }: GameRevealProps) {
  const { t } = useTranslation();
  const won = today.status === "won";
  const answer = today.answer;
  // Cover, title, the six rules and the sentence, in that order.
  const [shown] = useState(() =>
    Array.from({ length: MAX_ATTEMPTS + 3 }, () => new Animated.Value(reduceMotion ? 1 : 0))
  );
  const now = useNow();

  useEffect(() => {
    if (reduceMotion) {
      for (const value of shown) value.setValue(1);
      return;
    }
    const run = Animated.stagger(
      STAGGER_MS,
      shown.map((value) => Animated.spring(value, { ...SPRING, toValue: 1 }))
    );
    run.start();
    return () => run.stop();
  }, [reduceMotion, shown]);

  const rise = (value: Animated.Value, distance = 10) => ({
    opacity: value,
    transform: [
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }
    ]
  });

  const seconds = today.clip_seconds[Math.max(0, today.attempts_used - 1)] ?? 0;
  const sentence = won
    ? t("dailySong.end.won", { count: today.attempts_used, seconds })
    : t("dailySong.end.lost");
  const meta = stats
    ? [
        stats.current_streak > 0
          ? t("dailySong.end.streak", { count: stats.current_streak })
          : t("dailySong.end.noStreak"),
        t("dailySong.end.winRate", { value: Math.round(stats.win_rate * 100) }),
        t("dailySong.end.played", { count: stats.played })
      ].join(" · ")
    : null;

  const share = () => {
    void Share.share({ message: shareText(today, t("dailySong.title")) }).catch(() => undefined);
  };

  return (
    <View style={styles.wrap} testID="daily-song-reveal">
      <View style={styles.top}>
        <Animated.View
          style={[
            styles.cover,
            {
              opacity: shown[0],
              transform: [
                { scale: shown[0].interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }
              ]
            }
          ]}
        >
          {answer?.cover_url ? (
            <Image
              contentFit="cover"
              source={{ uri: answer.cover_url }}
              style={StyleSheet.absoluteFill}
              testID="daily-song-cover"
            />
          ) : null}
          {won ? null : <View style={styles.dim} />}
        </Animated.View>

        {answer ? (
          <Animated.View style={[styles.song, rise(shown[1])]}>
            <AppText accessibilityRole="header" style={styles.title}>
              {answer.title}
            </AppText>
            <AppText numberOfLines={1} style={styles.artist}>
              {answer.album_title ? `${answer.artist} · ${answer.album_title}` : answer.artist}
            </AppText>
          </Animated.View>
        ) : null}

        <View
          accessibilityLabel={t("dailySong.squaresA11y", {
            count: today.attempts_used,
            max: MAX_ATTEMPTS
          })}
          accessible
          style={styles.rules}
        >
          {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
            const result = today.guesses[index]?.result;
            return (
              <Animated.View
                key={index}
                style={[
                  styles.rule,
                  { backgroundColor: result ? RESULT_COLOR[result] : "rgba(255,255,255,0.1)" },
                  {
                    opacity: shown[2 + index],
                    transform: [{ scaleX: shown[2 + index] }]
                  }
                ]}
                testID={`daily-song-bar-${index}`}
              />
            );
          })}
        </View>

        <Animated.View style={rise(shown[MAX_ATTEMPTS + 2], 6)}>
          <AppText style={styles.sentence} testID="daily-song-sentence">
            {sentence}
          </AppText>
          {meta ? (
            <AppText style={styles.meta} testID="daily-song-meta">
              {meta}
            </AppText>
          ) : null}
        </Animated.View>
      </View>

      <View>
        <Pressable
          accessibilityHint={t("dailySong.shareHint")}
          accessibilityRole="button"
          onPress={share}
          style={({ pressed }) => [styles.share, pressed && styles.sharePressed]}
          testID="daily-song-share"
        >
          <AppText style={styles.shareLabel}>{t("dailySong.share")}</AppText>
        </Pressable>
        <AppText style={styles.next} testID="daily-song-next">
          {t("dailySong.nextIn", {
            time: formatCountdown(new Date(today.next_game_at).getTime() - now)
          })}
        </AppText>
      </View>
    </View>
  );
}

/** The clock, ticking once a second while the end screen is on. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const styles = StyleSheet.create({
  artist: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 13.5,
    marginTop: 3,
    textAlign: "center"
  },
  cover: {
    alignSelf: "center",
    backgroundColor: "#1c1c1f",
    borderRadius: 8,
    height: COVER,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { height: 22, width: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 25,
    width: COVER
  },
  dim: {
    backgroundColor: "rgba(11,12,12,0.45)",
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  meta: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.primary.regular,
    fontSize: 13,
    marginTop: 6,
    textAlign: "center"
  },
  next: {
    color: "#6f6f6f",
    fontFamily: fontFamily.primary.regular,
    fontSize: 12,
    marginTop: 12,
    textAlign: "center"
  },
  rule: { borderRadius: 3, height: 5, width: 30 },
  rules: { flexDirection: "row", gap: 6, justifyContent: "center", marginTop: 24 },
  sentence: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 16,
    marginTop: 14,
    textAlign: "center"
  },
  share: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingVertical: 15
  },
  shareLabel: { color: colors.neutrals[900], fontFamily: fontFamily.primary.bold, fontSize: 15 },
  sharePressed: { opacity: 0.85 },
  song: { marginTop: 20 },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 30,
    lineHeight: 36,
    textAlign: "center"
  },
  top: { paddingTop: 20 },
  wrap: { flexGrow: 1, justifyContent: "space-between", paddingHorizontal: 16 }
});
