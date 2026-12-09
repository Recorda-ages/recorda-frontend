import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import type { CurrentTrend, TrendKind } from "@/features/trends/types";
import { fontFamily } from "@/theme";

import { GetStartedButton } from "./GetStartedButton";
import { RecordDraw } from "./RecordDraw";

/** One slow turn of the record at rest, after the trend lands. */
const IDLE_TURN_MS = 12_000;

const KIND_ICONS: Record<TrendKind, string> = {
  ALBUM: "album",
  ARTIST: "account-music",
  MIXED: "music-box-multiple",
  TRACK: "music-note"
};

/** Timing from the prototype: a 3.4 s spin over five turns, then 1.7 s on the result. */
export const REVEAL_TIMING = {
  holdMs: 1700,
  reducedHoldMs: 900,
  reducedSpinMs: 500,
  spinMs: 3400,
  turns: 5
} as const;

type Phase = "idle" | "landed" | "spinning";

/** Shared with the screen's groove background, so the light follows the record. */
export type RevealMotion = Readonly<{
  /** 0 to 1: the light swelling when the needle lands, then settling. */
  pulse: Animated.Value;
  /** 0 to 1 over the spin, as the record turns. */
  spin: Animated.Value;
}>;

export function useRevealMotion(): RevealMotion {
  const [motion] = useState(() => ({ pulse: new Animated.Value(0), spin: new Animated.Value(0) }));
  return motion;
}

/** Gap between the words of the trend's name as they are pressed in. */
const WORD_STAGGER_MS = 90;

type TrendRevealProps = Readonly<{
  /** Runs `onStart` on its own a moment after the trend lands (the first trend does). */
  autoStart?: boolean;
  /** From `useRevealMotion`, when the screen's background follows the record. */
  motion?: RevealMotion;
  onStart: () => void;
  /** Shown under the main button once the trend lands, e.g. "Not now". */
  secondary?: ReactNode;
  startLabel: string;
  testIDPrefix?: string;
  trend: CurrentTrend;
}>;

/**
 * The trend of the week landing on a spinning record: the needle drops, the record turns,
 * then the trend's name pops in and the record glows. Used for the first trend (before
 * sign-up) and for the weekly reveal over the Feed.
 */
export function TrendReveal({
  autoStart = false,
  motion,
  onStart,
  secondary,
  startLabel,
  testIDPrefix = "first-trend",
  trend
}: TrendRevealProps) {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>("idle");
  const [turns, setTurns] = useState<number>(REVEAL_TIMING.turns);
  const ownMotion = useRevealMotion();
  const { pulse, spin } = motion ?? ownMotion;
  const [values] = useState(() => ({
    arm: new Animated.Value(0),
    bump: new Animated.Value(0),
    entry: new Animated.Value(0),
    glow: new Animated.Value(0),
    idle: new Animated.Value(0),
    prompt: new Animated.Value(0)
  }));
  const words = useMemo(() => trend.title.split(/\s+/).filter(Boolean), [trend.title]);
  const [wordValues] = useState(() => new Map<number, Animated.Value>());
  const wordValue = (index: number) => {
    let value = wordValues.get(index);
    if (!value) {
      value = new Animated.Value(0);
      wordValues.set(index, value);
    }
    return value;
  };
  const started = useRef(false);

  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    onStart();
  }, [onStart]);

  // The reveal runs once per mount; these refs keep it from restarting when the
  // navigation object or the callbacks change identity between renders.
  const latest = useRef({ autoStart, navigation, start, wordCount: words.length });
  useLayoutEffect(() => {
    latest.current = { autoStart, navigation, start, wordCount: words.length };
  });

  useEffect(() => {
    let cancelled = false;
    values.arm.setValue(0);
    spin.setValue(0);
    pulse.setValue(0);
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    let idleLoop: Animated.CompositeAnimation | undefined;

    const onLanded = (reduced: boolean) => {
      if (cancelled) return;
      setPhase("landed");
      // No sound: only a haptic when the trend lands.
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // Each word of the name is pressed into place, one after the other.
      const pressWords = Array.from({ length: latest.current.wordCount }, (_, index) =>
        Animated.spring(wordValue(index), {
          damping: 14,
          mass: 0.8,
          stiffness: 220,
          toValue: 1,
          useNativeDriver: true
        })
      );
      Animated.parallel([
        Animated.timing(values.glow, { duration: 500, toValue: 1, useNativeDriver: true }),
        // The record lies flat once the trend is in.
        Animated.spring(values.entry, {
          damping: 16,
          stiffness: 120,
          toValue: 2,
          useNativeDriver: true
        }),
        Animated.sequence([
          Animated.timing(pulse, {
            duration: 180,
            easing: Easing.out(Easing.quad),
            toValue: 1,
            useNativeDriver: true
          }),
          Animated.timing(pulse, {
            duration: 900,
            easing: Easing.inOut(Easing.quad),
            toValue: 0.35,
            useNativeDriver: true
          })
        ]),
        reduced ? Animated.parallel(pressWords) : Animated.stagger(WORD_STAGGER_MS, pressWords),
        Animated.timing(values.prompt, {
          delay: reduced ? 0 : 160 + WORD_STAGGER_MS * latest.current.wordCount,
          duration: 400,
          toValue: 1,
          useNativeDriver: true
        }),
        Animated.sequence([
          Animated.timing(values.bump, { duration: 96, toValue: -3, useNativeDriver: true }),
          Animated.timing(values.bump, { duration: 96, toValue: 1, useNativeDriver: true }),
          Animated.timing(values.bump, { duration: 128, toValue: 0, useNativeDriver: true })
        ])
      ]).start();
      if (!reduced) {
        // At rest the record keeps turning, slowly, like it is still playing.
        idleLoop = Animated.loop(
          Animated.timing(values.idle, {
            duration: IDLE_TURN_MS,
            easing: Easing.linear,
            toValue: 1,
            useNativeDriver: true
          })
        );
        idleLoop.start();
      }
      if (!latest.current.autoStart) return;
      // The next step opens on its own, unless the person already went there or left.
      holdTimer = setTimeout(
        () => {
          if (cancelled) return;
          const { navigation, start } = latest.current;
          if (navigation.isFocused && !navigation.isFocused()) return;
          start();
        },
        reduced ? REVEAL_TIMING.reducedHoldMs : REVEAL_TIMING.holdMs
      );
    };

    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        if (reduced) setTurns(0);
        setPhase("spinning");
        const dropAndSpin = () => {
          if (cancelled) return;
          // A light tap as the needle drops onto the record.
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          Animated.timing(values.arm, {
            duration: 700,
            easing: Easing.out(Easing.cubic),
            toValue: 1,
            useNativeDriver: true
          }).start();
          Animated.timing(spin, {
            duration: reduced ? REVEAL_TIMING.reducedSpinMs : REVEAL_TIMING.spinMs,
            // Slows down past the mark and settles back, like a platter braking.
            easing: reduced ? Easing.out(Easing.cubic) : Easing.bezier(0.16, 0.84, 0.3, 1.015),
            toValue: 1,
            useNativeDriver: true
          }).start(({ finished }) => {
            if (finished) onLanded(reduced);
          });
        };
        if (reduced) {
          values.entry.setValue(1);
          dropAndSpin();
          return;
        }
        // The record arrives tilted back in 3D, then the needle drops.
        Animated.spring(values.entry, {
          damping: 15,
          stiffness: 110,
          toValue: 1,
          useNativeDriver: true
        }).start(dropAndSpin);
      });

    return () => {
      cancelled = true;
      clearTimeout(holdTimer);
      idleLoop?.stop();
    };
    // wordValue only reads the stable map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulse, spin, values]);

  const landed = phase === "landed";

  return (
    <Animated.View style={[styles.content, { transform: [{ translateY: values.bump }] }]}>
      <AppText accessibilityRole="header" style={styles.heading}>
        {landed ? t("getStarted.firstTrend.heading") : t("getStarted.firstTrend.headingSpinning")}
      </AppText>
      <RecordDraw
        arm={values.arm}
        entry={values.entry}
        glow={values.glow}
        idle={values.idle}
        // The name goes on the label only once it is out, so the spin gives nothing away.
        labelText={landed ? trend.title : undefined}
        spin={spin}
        turns={turns}
      />
      <View accessibilityLiveRegion="polite" style={styles.reel}>
        {landed ? (
          <>
            <View style={styles.pill}>
              <Icon color="#00E2A9" size={14} source={KIND_ICONS[trend.item_type]} />
              <AppText style={styles.pillText}>
                {t(`getStarted.kind.${trend.item_type}`, { count: trend.item_count })}
              </AppText>
            </View>
            <View
              accessibilityLabel={trend.title}
              accessibilityRole="text"
              accessible
              style={styles.titleRow}
              testID={`${testIDPrefix}-title`}
            >
              {words.map((word, index) => {
                const value = wordValue(index);
                return (
                  <Animated.Text
                    key={`${index}-${word}`}
                    style={[
                      styles.trendTitle,
                      {
                        opacity: value.interpolate({
                          extrapolate: "clamp",
                          inputRange: [0, 0.6],
                          outputRange: [0, 1]
                        }),
                        // Pressed in from above, a little large, like a stamp.
                        transform: [
                          {
                            translateY: value.interpolate({
                              inputRange: [0, 1],
                              outputRange: [-10, 0]
                            })
                          },
                          {
                            scale: value.interpolate({
                              inputRange: [0, 1],
                              outputRange: [1.35, 1]
                            })
                          }
                        ]
                      }
                    ]}
                  >
                    {word}
                  </Animated.Text>
                );
              })}
            </View>
            <Animated.Text style={[styles.prompt, { opacity: values.prompt }]}>
              {trend.prompt}
            </Animated.Text>
          </>
        ) : null}
      </View>
      <View style={styles.spacer} />
      <View
        pointerEvents={landed ? "auto" : "none"}
        style={[styles.actions, !landed && styles.hidden]}
      >
        <GetStartedButton
          disabled={!landed}
          label={startLabel}
          onPress={start}
          testID={`${testIDPrefix}-start`}
        />
        {secondary}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  actions: {
    alignSelf: "stretch",
    gap: 8
  },
  content: {
    alignItems: "center",
    flex: 1,
    paddingBottom: 16,
    paddingHorizontal: 24,
    paddingTop: 6
  },
  heading: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 26,
    letterSpacing: -0.78,
    lineHeight: 30,
    minHeight: 60,
    textAlign: "center",
    textAlignVertical: "center"
  },
  hidden: {
    opacity: 0
  },
  pill: {
    alignItems: "center",
    backgroundColor: "rgba(0,226,169,0.12)",
    borderRadius: 999,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5
  },
  pillText: {
    color: "#00E2A9",
    fontFamily: fontFamily.primary.bold,
    fontSize: 12
  },
  prompt: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 300,
    textAlign: "center"
  },
  reel: {
    alignItems: "center",
    gap: 6,
    minHeight: 104
  },
  spacer: {
    flex: 1
  },
  titleRow: {
    columnGap: 6,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    maxWidth: 300
  },
  trendTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 22,
    letterSpacing: -0.44,
    lineHeight: 26,
    textAlign: "center"
  }
});
