import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { AuthorAvatar } from "@/features/trends/components/AuthorAvatar";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { colors, fontFamily } from "@/theme";

import { useDailySongFriends, useDailySongStats, useDailySongToday } from "../hooks/useDailySong";

const GROOVES = require("../../get-started/assets/disc-grooves.png");

const PAPER = "#EDE6D6";
const INK = "#151515";
const DISC = 132;
const FRIENDS = 4;
const SPRING = { damping: 14, mass: 1, stiffness: 120, useNativeDriver: true } as const;

type DailySongCardProps = Readonly<{ onPlay: () => void }>;

/**
 * Today's challenge on the Search tab: a cream paper sleeve with the record sliding out,
 * friends who already played, the streak and "Jogar". Once played it shows the result.
 * Hidden while loading, on error, or when there is no game today.
 */
export function DailySongCard({ onPlay }: DailySongCardProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const today = useDailySongToday();
  const stats = useDailySongStats(Boolean(today.data));
  const friends = useDailySongFriends(Boolean(today.data));
  const [enter] = useState(() => new Animated.Value(0));
  const [disc] = useState(() => new Animated.Value(0));
  const ready = Boolean(today.data);

  useEffect(() => {
    if (!ready) return;
    if (reduceMotion) {
      enter.setValue(1);
      disc.setValue(1);
      return;
    }
    const run = Animated.parallel([
      Animated.spring(enter, { ...SPRING, toValue: 1 }),
      Animated.sequence([
        Animated.delay(250),
        Animated.spring(disc, { ...SPRING, damping: 16, stiffness: 70, toValue: 1 })
      ])
    ]);
    run.start();
    return () => run.stop();
  }, [disc, enter, ready, reduceMotion]);

  if (!today.data) return null;

  const game = today.data;
  const played = game.status !== "playing";
  const started = game.attempts_used > 0;
  const streak = stats.data?.current_streak ?? 0;
  const people = (friends.data ?? []).slice(0, FRIENDS);

  let status = t("dailySong.card.subtitle");
  if (game.status === "won") status = t("dailySong.card.won", { count: game.attempts_used });
  else if (game.status === "lost") status = t("dailySong.card.lost");

  let action = t("dailySong.card.play");
  if (played) action = t("dailySong.card.seeResult");
  else if (started) action = t("dailySong.card.continue");

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          opacity: enter,
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }
          ]
        }
      ]}
      testID="daily-song-card"
    >
      <Animated.View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.disc,
          {
            transform: [
              {
                translateX: disc.interpolate({ inputRange: [0, 1], outputRange: [-DISC * 0.7, 0] })
              },
              { rotate: disc.interpolate({ inputRange: [0, 1], outputRange: ["-200deg", "0deg"] }) }
            ]
          }
        ]}
      >
        <Image contentFit="cover" source={GROOVES} style={StyleSheet.absoluteFill} />
        <View style={styles.discLabel}>
          {played && game.answer?.cover_url ? (
            <Image
              contentFit="cover"
              source={{ uri: game.answer.cover_url }}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <AppText style={styles.discMark}>?</AppText>
          )}
        </View>
      </Animated.View>

      <Pressable
        accessibilityHint={t("dailySong.card.hint")}
        accessibilityLabel={`${t("dailySong.title")}. ${status}`}
        accessibilityRole="button"
        onPress={onPlay}
        style={({ pressed }) => [styles.sleeve, pressed && styles.pressed]}
        testID="daily-song-card-open"
      >
        <View style={styles.head}>
          <AppText style={styles.kicker}>{t("dailySong.card.kicker")}</AppText>
          <AppText style={styles.number}>{`Nº ${game.game_number}`}</AppText>
        </View>
        <AppText style={styles.title}>{t("dailySong.title")}</AppText>
        <AppText style={styles.subtitle} testID="daily-song-card-status">
          {status}
        </AppText>
        <View style={styles.footer}>
          <View style={styles.button}>
            <AppText style={styles.buttonLabel}>{action}</AppText>
          </View>
          {streak > 0 ? (
            <AppText style={styles.streak}>{t("dailySong.card.streak", { count: streak })}</AppText>
          ) : null}
          {people.length > 0 ? (
            <View
              accessibilityLabel={t("dailySong.card.friendsA11y", {
                count: friends.data?.length ?? 0
              })}
              accessible
              style={styles.friends}
              testID="daily-song-card-friends"
            >
              {people.map((play, index) => (
                <View
                  key={play.user.user_id}
                  style={[styles.friend, index > 0 && styles.friendOverlap]}
                >
                  <AuthorAvatar author={play.user} ringColor={PAPER} size={24} />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: INK,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9
  },
  buttonLabel: { color: "#FFFFFF", fontFamily: fontFamily.primary.bold, fontSize: 13 },
  disc: {
    backgroundColor: "#0c0c0d",
    borderRadius: DISC / 2,
    height: DISC,
    overflow: "hidden",
    position: "absolute",
    right: 0,
    top: 18,
    width: DISC
  },
  discLabel: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: 24,
    height: 48,
    justifyContent: "center",
    left: (DISC - 48) / 2,
    overflow: "hidden",
    position: "absolute",
    top: (DISC - 48) / 2,
    width: 48
  },
  discMark: { color: "#06231b", fontFamily: fontFamily.display.bold, fontSize: 20 },
  footer: { alignItems: "center", flexDirection: "row", gap: 10, marginTop: 16 },
  friend: { borderRadius: 13 },
  friendOverlap: { marginLeft: -8 },
  friends: { flexDirection: "row", marginLeft: "auto" },
  head: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  kicker: {
    color: "#0a7a5d",
    fontFamily: fontFamily.primary.bold,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase"
  },
  number: {
    color: "rgba(21,21,21,0.45)",
    fontFamily: fontFamily.primary.bold,
    fontSize: 10,
    letterSpacing: 1.5
  },
  pressed: { transform: [{ scale: 0.985 }] },
  sleeve: {
    backgroundColor: PAPER,
    borderRadius: 18,
    marginRight: 56,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16
  },
  streak: { color: "rgba(21,21,21,0.7)", fontFamily: fontFamily.primary.semiBold, fontSize: 12 },
  subtitle: {
    color: "rgba(21,21,21,0.7)",
    fontFamily: fontFamily.primary.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4
  },
  title: { color: INK, fontFamily: fontFamily.display.bold, fontSize: 24, marginTop: 6 },
  wrap: { marginBottom: 20, marginHorizontal: 16, marginTop: 8 }
});
