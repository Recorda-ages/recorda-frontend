import { useNavigation } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, useToast } from "@/components/ui";
import { GrooveBackground } from "@/components/ui/GrooveBackground";
import type { Track } from "@/features/music/services/musicService";
import { TREND_SCREEN_BACKGROUND } from "@/features/trends/utils/screen";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { ApiError } from "@/services/api";
import { colors, fontFamily, withOpacity } from "@/theme";

import { GameDisc } from "../components/GameDisc";
import { GameReveal } from "../components/GameReveal";
import { GuessInput } from "../components/GuessInput";
import { GuessSlots } from "../components/GuessSlots";
import { useClipPlayer } from "../hooks/useClipPlayer";
import { useDailySongGuess, useDailySongStats, useDailySongToday } from "../hooks/useDailySong";
import type { DailySongGuessBody } from "../types";
import { formatClock, MAX_ATTEMPTS } from "../utils/result";

const GROOVE_CENTERS = [{ x: 0.5, y: 0.3 }] as const;
const TICK_MS = 250;

/** "13/12" from the game's date (YYYY-MM-DD), without time zone surprises. */
function shortDate(isoDate: string) {
  const [, month, day] = isoDate.split("-");
  return month && day ? `${day}/${month}` : isoDate;
}

/**
 * The daily "guess the song": the record plays only what is unlocked, each miss or skip
 * opens more, and after six tries (or the right one) the song is revealed. A side game:
 * nothing is posted, the only action at the end is sharing the squares.
 */
export function DailySongGameScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { showToast } = useToast();
  const today = useDailySongToday();
  const game = today.data;
  const finished = game ? game.status !== "playing" : false;
  const stats = useDailySongStats(finished);
  const guess = useDailySongGuess();
  const unlocked = game?.unlocked_seconds ?? 1;
  const clip = useClipPlayer(unlocked);
  const [progress] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  const [freshIndex, setFreshIndex] = useState<number | null>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const openedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const guessedIds = useMemo(
    () =>
      new Set(
        (game?.guesses ?? []).flatMap((item) => (item.track ? [item.track.deezer_track_id] : []))
      ),
    [game?.guesses]
  );

  // The ring's green part runs with the clip; the clock under the disc follows it.
  useEffect(() => {
    if (!clip.playing) {
      progress.setValue(0);
      return;
    }
    const run = Animated.timing(progress, {
      duration: unlocked * 1000,
      easing: Easing.linear,
      toValue: unlocked,
      useNativeDriver: true
    });
    run.start();
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => {
      run.stop();
      clearInterval(timer);
    };
  }, [clip.playing, progress, unlocked]);

  useEffect(() => {
    if (finished) clip.stop();
  }, [clip, finished]);

  useEffect(
    () => () => {
      if (openedTimer.current) clearTimeout(openedTimer.current);
    },
    []
  );

  const flash = () => {
    if (reduceMotion) return;
    pulse.setValue(1);
    Animated.timing(pulse, { duration: 700, toValue: 0, useNativeDriver: true }).start();
  };

  const send = (body: DailySongGuessBody) => {
    if (guess.isPending) return;
    clip.stop();
    guess.mutate(body, {
      onError: (error) => {
        if (error instanceof ApiError && error.status === 409) {
          void today.refetch();
          return;
        }
        showToast(
          error instanceof ApiError && error.status === 422
            ? t("dailySong.errors.invalid")
            : t("dailySong.errors.generic")
        );
      },
      onSuccess: (response) => {
        setFreshIndex(response.guesses.length - 1);
        flash();
        if (response.status !== "playing") return;
        // "+4s de sulco": what the miss or the skip just opened.
        const gained = response.unlocked_seconds - unlocked;
        if (gained > 0) {
          setOpened(gained);
          if (openedTimer.current) clearTimeout(openedTimer.current);
          openedTimer.current = setTimeout(() => setOpened(null), 1800);
        }
      }
    });
  };

  const pick = (track: Track) => send({ deezer_track_id: String(track.id) });

  let body = null;
  if (!game) {
    body =
      today.isError || today.data === null ? (
        <View style={styles.feedback}>
          <AppText accessibilityRole="alert" style={styles.feedbackText}>
            {today.data === null ? t("dailySong.unavailable") : t("dailySong.errors.load")}
          </AppText>
          {today.isError ? (
            <Pressable accessibilityRole="button" onPress={() => void today.refetch()}>
              <AppText color="primary">{t("dailySong.retry")}</AppText>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <ActivityIndicator
          accessibilityLabel={t("dailySong.loading")}
          color={colors.primary[500]}
          style={styles.loading}
        />
      );
  }

  const elapsed =
    clip.playing && clip.startedAt ? Math.min(unlocked, (now - clip.startedAt) / 1000) : 0;
  const next = game ? game.clip_seconds[Math.min(game.attempts_used + 1, MAX_ATTEMPTS - 1)] : 0;
  const skipGain = game && next ? next - unlocked : 0;
  const lastTry = game ? game.attempts_used >= MAX_ATTEMPTS - 1 : false;

  return (
    <View style={styles.screen} testID="daily-song-screen">
      <GrooveBackground centers={GROOVE_CENTERS} pulse={pulse} />
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          accessibilityLabel={t("dailySong.close")}
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => navigation.goBack()}
          style={styles.close}
          testID="daily-song-close"
        >
          <Icon color={colors.neutrals[200]} size={24} source="close" />
        </Pressable>
        <View style={styles.headerCopy}>
          {game ? (
            <AppText style={styles.headerKicker}>
              {`Nº ${game.game_number} · ${shortDate(game.game_date)}`}
            </AppText>
          ) : null}
          <AppText accessibilityRole="header" style={styles.headerTitle}>
            {t("dailySong.title")}
          </AppText>
        </View>
        <View style={styles.close} />
      </View>

      {body}

      {game && finished ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
          <GameDisc
            clipSeconds={game.clip_seconds}
            coverUrl={game.answer?.cover_url ?? null}
            gameNumber={game.game_number}
            playing={false}
            progress={progress}
            reduceMotion={reduceMotion}
            revealed
            unlockedSeconds={game.unlocked_seconds}
          />
          <GameReveal reduceMotion={reduceMotion} stats={stats.data} today={game} />
        </ScrollView>
      ) : null}

      {game && !finished ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.play}
        >
          <ScrollView
            contentContainerStyle={styles.playContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View>
              <GameDisc
                clipSeconds={game.clip_seconds}
                coverUrl={null}
                gameNumber={game.game_number}
                playing={clip.playing}
                progress={progress}
                reduceMotion={reduceMotion}
                revealed={false}
                unlockedSeconds={unlocked}
              />
              {opened ? (
                <View
                  accessibilityLiveRegion="polite"
                  style={styles.opened}
                  testID="daily-song-opened"
                >
                  <AppText style={styles.openedText}>
                    {t("dailySong.opened", { count: opened })}
                  </AppText>
                </View>
              ) : null}
            </View>

            <View style={styles.controls}>
              <AppText style={styles.clock} testID="daily-song-clock">
                <AppText style={styles.clockNow}>{formatClock(elapsed)}</AppText>
                {` / ${formatClock(unlocked)}`}
              </AppText>
              <Pressable
                accessibilityLabel={
                  clip.playing ? t("dailySong.stop") : t("dailySong.playClip", { count: unlocked })
                }
                accessibilityRole="button"
                onPress={clip.playing ? clip.stop : clip.play}
                style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}
                testID="daily-song-play"
              >
                <Icon
                  color={colors.neutrals[900]}
                  size={34}
                  source={clip.playing ? "stop" : "play"}
                />
              </Pressable>
              <Pressable
                accessibilityLabel={
                  lastTry ? t("dailySong.giveUp") : t("dailySong.skipA11y", { count: skipGain })
                }
                accessibilityRole="button"
                disabled={guess.isPending}
                hitSlop={8}
                onPress={() => send({ skip: true })}
                style={styles.skip}
                testID="daily-song-skip"
              >
                <AppText style={styles.skipLabel}>
                  {lastTry ? t("dailySong.giveUpShort") : t("dailySong.skip")}
                </AppText>
                {lastTry ? null : <AppText style={styles.skipGain}>{`+${skipGain}s`}</AppText>}
              </Pressable>
            </View>

            <GuessSlots
              freshIndex={freshIndex}
              guesses={game.guesses}
              reduceMotion={reduceMotion}
            />
          </ScrollView>
          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 12 }]}>
            <GuessInput busy={guess.isPending} guessedIds={guessedIds} onPick={pick} />
          </View>
        </KeyboardAvoidingView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  clock: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13,
    width: 84
  },
  clockNow: { color: "#FFFFFF" },
  close: { alignItems: "center", height: 32, justifyContent: "center", width: 32 },
  controls: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
    marginTop: 14
  },
  feedback: { alignItems: "center", gap: 12, paddingHorizontal: 24, paddingVertical: 60 },
  feedbackText: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    textAlign: "center"
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 6,
    paddingHorizontal: 16
  },
  headerCopy: { alignItems: "center" },
  headerKicker: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.bold,
    fontSize: 10.5,
    letterSpacing: 2
  },
  headerTitle: { color: "#FFFFFF", fontFamily: fontFamily.display.bold, fontSize: 19 },
  inputBar: { paddingHorizontal: 16, paddingTop: 8 },
  loading: { paddingVertical: 80 },
  opened: {
    alignSelf: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.16),
    borderColor: withOpacity(colors.primary[500], 0.6),
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
    position: "absolute",
    top: -6
  },
  openedText: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: "uppercase"
  },
  play: { flex: 1 },
  playButton: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: 34,
    height: 68,
    justifyContent: "center",
    shadowColor: colors.primary[500],
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    width: 68
  },
  playContent: { paddingHorizontal: 16, paddingTop: 6 },
  pressed: { transform: [{ scale: 0.95 }] },
  screen: { backgroundColor: TREND_SCREEN_BACKGROUND, flex: 1 },
  skip: { alignItems: "flex-end", width: 84 },
  skipGain: { color: colors.neutrals[300], fontFamily: fontFamily.primary.regular, fontSize: 11 },
  skipLabel: { color: "#FFFFFF", fontFamily: fontFamily.primary.bold, fontSize: 14 }
});
