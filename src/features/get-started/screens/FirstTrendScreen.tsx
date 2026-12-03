import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { useAudioPlayer } from "expo-audio";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Vibration,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, ErrorState, GlassBackground, Loading, ScreenHeader } from "@/components/ui";
import type { CurrentTrend, TrendKind } from "@/features/trends/types";
import { fontFamily } from "@/theme";

import { getStartedService } from "../api/getStartedService";
import { GetStartedButton } from "../components/GetStartedButton";
import { RecordDraw } from "../components/RecordDraw";

export const FIRST_TREND_QUERY_KEY = ["get-started", "trend"] as const;

const CRACKLE = require("@/assets/sounds/record-crackle.wav");
const LAND = require("@/assets/sounds/record-land.wav");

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

/**
 * The trend of the week, shown to someone without an account as their first trend. A record
 * spins with the needle down, then the trend lands: its name pops in, the record glows and
 * the editor opens on its own a moment later (or at once with "Do this trend"). It is the
 * same trend for everyone that week; nothing is drawn on the device.
 */
export function FirstTrendScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const trend = useQuery({
    queryFn: ({ signal }) => getStartedService.getCurrentTrend(signal),
    queryKey: FIRST_TREND_QUERY_KEY,
    retry: 1,
    staleTime: 5 * 60_000
  });

  const header = (
    <ScreenHeader
      backLabel={t("trends.back")}
      onBack={() => navigation.goBack()}
      title={t("getStarted.firstTrend.title")}
    />
  );

  let body;
  if (trend.isPending) {
    body = <Loading label={t("trends.loading")} />;
  } else if (trend.isError) {
    body = (
      <View style={styles.feedback}>
        <ErrorState message={t("getStarted.firstTrend.error")} />
        <GetStartedButton
          label={t("feed.retry")}
          onPress={() => void trend.refetch()}
          testID="first-trend-retry"
          variant="secondary"
        />
      </View>
    );
  } else if (!trend.data) {
    // Trends switched off on the server: go on to the account without a first card.
    body = (
      <View style={styles.feedback}>
        <AppText style={styles.heading}>{t("getStarted.firstTrend.unavailableTitle")}</AppText>
        <AppText style={styles.prompt}>{t("getStarted.firstTrend.unavailableBody")}</AppText>
        <GetStartedButton
          label={t("getStarted.firstTrend.createAccount")}
          onPress={() => navigation.navigate("SignUpIntro")}
          style={styles.cta}
          testID="first-trend-create-account"
        />
      </View>
    );
  } else {
    body = <TrendReveal trend={trend.data} />;
  }

  return (
    <View style={styles.screen} testID="first-trend-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
        {header}
        {body}
      </SafeAreaView>
    </View>
  );
}

function TrendReveal({ trend }: Readonly<{ trend: CurrentTrend }>) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>("idle");
  const [turns, setTurns] = useState<number>(REVEAL_TIMING.turns);
  const [values] = useState(() => ({
    arm: new Animated.Value(0),
    bump: new Animated.Value(0),
    glow: new Animated.Value(0),
    name: new Animated.Value(0),
    prompt: new Animated.Value(0),
    spin: new Animated.Value(0)
  }));
  const crackle = useAudioPlayer(CRACKLE);
  const land = useAudioPlayer(LAND);
  const opened = useRef(false);

  const openEditor = useCallback(() => {
    if (opened.current) return;
    opened.current = true;
    navigation.navigate("TrendBuild", { firstTrend: true, trendId: trend.trend_id });
  }, [navigation, trend.trend_id]);

  // The reveal runs once per mount; these refs keep it from restarting when the
  // navigation object or the players change identity between renders.
  const latest = useRef({ crackle, land, navigation, openEditor });
  useLayoutEffect(() => {
    latest.current = { crackle, land, navigation, openEditor };
  });

  useEffect(() => {
    let cancelled = false;
    const { crackle, land } = latest.current;
    values.arm.setValue(0);
    values.spin.setValue(0);
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    let stopCrackle: ReturnType<typeof setTimeout> | undefined;

    const onLanded = (reduced: boolean) => {
      if (cancelled) return;
      setPhase("landed");
      stopCrackle = setTimeout(() => safely(() => crackle.pause()), 300);
      safely(() => {
        land.volume = 0.12;
        land.play();
      });
      if (Platform.OS === "android") Vibration.vibrate([0, 18, 50, 34]);
      Animated.parallel([
        Animated.timing(values.glow, { duration: 500, toValue: 1, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(values.name, {
            duration: 300,
            easing: Easing.out(Easing.cubic),
            toValue: 1.04,
            useNativeDriver: true
          }),
          Animated.timing(values.name, { duration: 200, toValue: 1, useNativeDriver: true })
        ]),
        Animated.timing(values.prompt, { duration: 400, toValue: 1, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(values.bump, { duration: 96, toValue: -3, useNativeDriver: true }),
          Animated.timing(values.bump, { duration: 96, toValue: 1, useNativeDriver: true }),
          Animated.timing(values.bump, { duration: 128, toValue: 0, useNativeDriver: true })
        ])
      ]).start();
      // The editor opens on its own, unless the person already went there or left.
      holdTimer = setTimeout(
        () => {
          if (cancelled) return;
          const { navigation, openEditor } = latest.current;
          if (navigation.isFocused && !navigation.isFocused()) return;
          openEditor();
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
        safely(() => {
          crackle.loop = true;
          crackle.volume = 0.05;
          crackle.play();
        });
        Animated.timing(values.arm, {
          duration: 700,
          easing: Easing.out(Easing.cubic),
          toValue: 1,
          useNativeDriver: true
        }).start();
        Animated.timing(values.spin, {
          duration: reduced ? REVEAL_TIMING.reducedSpinMs : REVEAL_TIMING.spinMs,
          easing: Easing.out(Easing.cubic),
          toValue: 1,
          useNativeDriver: true
        }).start(({ finished }) => {
          if (finished) onLanded(reduced);
        });
      });

    return () => {
      cancelled = true;
      clearTimeout(holdTimer);
      clearTimeout(stopCrackle);
      safely(() => crackle.pause());
    };
  }, [values]);

  const landed = phase === "landed";
  const nameScale = values.name.interpolate({
    inputRange: [0, 1, 1.04],
    outputRange: [0.92, 1, 1.04]
  });

  return (
    <Animated.View style={[styles.content, { transform: [{ translateY: values.bump }] }]}>
      <AppText accessibilityRole="header" style={styles.heading}>
        {landed ? t("getStarted.firstTrend.heading") : t("getStarted.firstTrend.headingSpinning")}
      </AppText>
      <RecordDraw arm={values.arm} glow={values.glow} spin={values.spin} turns={turns} />
      <View accessibilityLiveRegion="polite" style={styles.reel}>
        {landed ? (
          <>
            <View style={styles.pill}>
              <Icon color="#00E2A9" size={14} source={KIND_ICONS[trend.item_type]} />
              <AppText style={styles.pillText}>
                {t(`getStarted.kind.${trend.item_type}`, { count: trend.item_count })}
              </AppText>
            </View>
            <Animated.Text
              style={[
                styles.trendTitle,
                {
                  opacity: values.name.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.4, 1],
                    extrapolate: "clamp"
                  }),
                  transform: [{ scale: nameScale }]
                }
              ]}
              testID="first-trend-title"
            >
              {trend.title}
            </Animated.Text>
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
          label={t("getStarted.firstTrend.start")}
          onPress={openEditor}
          testID="first-trend-start"
        />
      </View>
    </Animated.View>
  );
}

/** Players can be released by the time a timer fires; sound is never worth a crash. */
function safely(action: () => void) {
  try {
    action();
  } catch {
    // ignore
  }
}

const styles = StyleSheet.create({
  actions: {
    alignSelf: "stretch"
  },
  content: {
    alignItems: "center",
    flex: 1,
    paddingBottom: 16,
    paddingHorizontal: 24,
    paddingTop: 6
  },
  cta: {
    alignSelf: "stretch",
    marginTop: 24
  },
  feedback: {
    gap: 12,
    padding: 24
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
  safe: {
    flex: 1
  },
  screen: {
    flex: 1
  },
  spacer: {
    flex: 1
  },
  trendTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 22,
    letterSpacing: -0.44,
    lineHeight: 26,
    maxWidth: 300,
    textAlign: "center"
  }
});
