import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Pressable, Share, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

import type { DailySongStats, DailySongToday, GuessResult } from "../types";
import { formatCountdown, MAX_ATTEMPTS, shareText } from "../utils/result";

const RED = "#FF5C7F";
const YELLOW = "#E8C35A";
/** The record has stopped and the label turned when the rest comes in. */
const AFTER_STOP_MS = 1500;
const STAGGER_MS = 90;

const BAR: Record<GuessResult, string> = {
  artist: YELLOW,
  correct: colors.primary[500],
  skip: colors.neutrals[500],
  wrong: RED
};

type GameRevealProps = Readonly<{
  reduceMotion: boolean;
  stats: DailySongStats | undefined;
  today: DailySongToday;
}>;

/** The end of the day's game: the stamp, the song, the squares, the numbers and sharing. */
export function GameReveal({ reduceMotion, stats, today }: GameRevealProps) {
  const { t } = useTranslation();
  const won = today.status === "won";
  const answer = today.answer;
  const words = answer ? answer.title.split(/\s+/) : [];
  // One value per piece, in order: stamp, title words, bars, then the numbers.
  const pieces = 1 + words.length + MAX_ATTEMPTS + 1;
  const [shown] = useState(() =>
    Array.from({ length: pieces }, () => new Animated.Value(reduceMotion ? 1 : 0))
  );
  const now = useNow();
  const left = new Date(today.next_game_at).getTime() - now;

  useEffect(() => {
    if (reduceMotion) {
      for (const value of shown) value.setValue(1);
      return;
    }
    const run = Animated.sequence([
      Animated.delay(AFTER_STOP_MS),
      Animated.stagger(
        STAGGER_MS,
        shown.map((value) =>
          Animated.spring(value, { damping: 12, stiffness: 200, toValue: 1, useNativeDriver: true })
        )
      )
    ]);
    run.start();
    return () => run.stop();
  }, [reduceMotion, shown]);

  const pop = (value: Animated.Value, from = 0.6) => ({
    opacity: value,
    transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) }]
  });

  const share = () => {
    void Share.share({ message: shareText(today, t("dailySong.title")) }).catch(() => undefined);
  };

  return (
    <View style={styles.wrap} testID="daily-song-reveal">
      <Animated.View
        accessibilityRole="header"
        style={[
          styles.stamp,
          won ? styles.stampWon : styles.stampLost,
          {
            opacity: shown[0],
            transform: [
              { rotate: "-7deg" },
              { scale: shown[0].interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }
            ]
          }
        ]}
        testID="daily-song-stamp"
      >
        <AppText style={[styles.stampTop, !won && styles.stampTopLost]}>
          {won ? t("dailySong.won") : t("dailySong.lost")}
        </AppText>
        {won ? (
          <AppText style={styles.stampBottom}>
            {t("dailySong.wonOn", { count: today.attempts_used })}
          </AppText>
        ) : null}
      </Animated.View>

      {answer ? (
        <View style={styles.song}>
          <AppText style={styles.kicker}>{t("dailySong.todaysSong")}</AppText>
          <View accessibilityLabel={answer.title} accessible style={styles.title}>
            {words.map((word, index) => (
              <Animated.Text
                key={`${word}-${index}`}
                style={[styles.titleWord, pop(shown[1 + index], 1.4)]}
              >
                {word}
              </Animated.Text>
            ))}
          </View>
          <AppText numberOfLines={1} style={styles.artist}>
            {answer.album_title ? `${answer.artist} · ${answer.album_title}` : answer.artist}
          </AppText>
        </View>
      ) : null}

      <View
        accessibilityLabel={t("dailySong.squaresA11y", {
          count: today.attempts_used,
          max: MAX_ATTEMPTS
        })}
        accessible
        style={styles.bars}
      >
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const result = today.guesses[index]?.result;
          return (
            <Animated.View
              key={index}
              style={[
                styles.bar,
                { backgroundColor: result ? BAR[result] : "rgba(255,255,255,0.1)" },
                pop(shown[1 + words.length + index], 0.2)
              ]}
              testID={`daily-song-bar-${index}`}
            />
          );
        })}
      </View>

      {stats ? (
        <Animated.View
          style={[styles.stats, pop(shown[pieces - 1], 0.9)]}
          testID="daily-song-stats"
        >
          <Stat label={t("dailySong.stats.played")} value={String(stats.played)} />
          <Stat
            label={t("dailySong.stats.winRate")}
            value={`${Math.round(stats.win_rate * 100)}%`}
          />
          <Stat
            highlight
            label={t("dailySong.stats.streak")}
            value={String(stats.current_streak)}
          />
          <Stat label={t("dailySong.stats.best")} value={String(stats.best_streak)} />
        </Animated.View>
      ) : null}

      <AppText style={styles.next} testID="daily-song-next">
        {t("dailySong.nextIn", { time: formatCountdown(left) })}
      </AppText>
      <Pressable
        accessibilityHint={t("dailySong.shareHint")}
        accessibilityRole="button"
        onPress={share}
        style={({ pressed }) => [styles.share, pressed && styles.sharePressed]}
        testID="daily-song-share"
      >
        <AppText style={styles.shareLabel}>{t("dailySong.share")}</AppText>
      </Pressable>
    </View>
  );
}

function Stat({
  highlight = false,
  label,
  value
}: Readonly<{ highlight?: boolean; label: string; value: string }>) {
  return (
    <View accessibilityLabel={`${value} ${label}`} accessible style={styles.stat}>
      <AppText style={[styles.statValue, highlight && styles.statHighlight]}>{value}</AppText>
      <AppText style={styles.statLabel}>{label}</AppText>
    </View>
  );
}

/** The clock, ticking once a second while the reveal is on screen. */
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
    color: colors.neutrals[200],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13,
    marginTop: 4,
    textAlign: "center"
  },
  bar: { borderRadius: 3, flex: 1, height: 7 },
  bars: { flexDirection: "row", gap: 8, marginTop: 22, paddingHorizontal: 24 },
  kicker: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.bold,
    fontSize: 10.5,
    letterSpacing: 2.4,
    textAlign: "center",
    textTransform: "uppercase"
  },
  next: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.primary.regular,
    fontSize: 12,
    marginTop: 18,
    textAlign: "center"
  },
  share: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: 999,
    marginHorizontal: 4,
    marginTop: 12,
    paddingVertical: 15
  },
  shareLabel: { color: colors.neutrals[900], fontFamily: fontFamily.primary.bold, fontSize: 15 },
  sharePressed: { opacity: 0.85 },
  song: { marginTop: 18 },
  stamp: {
    alignItems: "center",
    alignSelf: "center",
    borderRadius: 10,
    borderWidth: 2.5,
    marginTop: -34,
    paddingHorizontal: 14,
    paddingVertical: 6
  },
  stampBottom: {
    color: colors.primary[500],
    fontFamily: fontFamily.display.bold,
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: "uppercase"
  },
  stampLost: { backgroundColor: "rgba(12,12,13,0.86)", borderColor: colors.neutrals[200] },
  stampTop: {
    color: colors.primary[500],
    fontFamily: fontFamily.display.bold,
    fontSize: 18,
    letterSpacing: 2,
    textTransform: "uppercase"
  },
  stampTopLost: { color: colors.neutrals[100] },
  stampWon: { backgroundColor: "rgba(12,12,13,0.86)", borderColor: colors.primary[500] },
  stat: { alignItems: "center", flex: 1 },
  statHighlight: { color: YELLOW },
  statLabel: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 11,
    marginTop: 2
  },
  statValue: { color: "#FFFFFF", fontFamily: fontFamily.display.bold, fontSize: 24 },
  stats: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.12)",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    marginTop: 22,
    paddingVertical: 14
  },
  title: {
    columnGap: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    marginTop: 6
  },
  titleWord: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 32,
    lineHeight: 38
  },
  wrap: { paddingHorizontal: 20 }
});
