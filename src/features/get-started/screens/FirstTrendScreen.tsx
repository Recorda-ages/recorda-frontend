import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, ErrorState, GlassBackground, Loading, ScreenHeader } from "@/components/ui";
import type { TrendKind } from "@/features/trends/types";
import { fontFamily } from "@/theme";

import { getStartedService } from "../api/getStartedService";
import { GetStartedButton } from "../components/GetStartedButton";

export const FIRST_TREND_QUERY_KEY = ["get-started", "trend"] as const;

const KIND_ICONS: Record<TrendKind, string> = {
  ALBUM: "album",
  ARTIST: "account-music",
  MIXED: "music-box-multiple",
  TRACK: "music-note"
};

/** A record that spins for a moment when the trend comes in, then settles. */
function Record() {
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        Animated.timing(turn, {
          duration: 2400,
          easing: Easing.out(Easing.cubic),
          toValue: 1,
          useNativeDriver: true
        }).start();
      });
    return () => {
      cancelled = true;
    };
  }, [turn]);

  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "1080deg"] });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.recordStage}
    >
      <Animated.View style={[styles.record, { transform: [{ rotate }] }]}>
        {[220, 186, 152].map((size) => (
          <View
            key={size}
            style={[styles.groove, { borderRadius: size / 2, height: size, width: size }]}
          />
        ))}
        <View style={styles.label}>
          <View style={styles.hole} />
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * The trend of the week, shown to someone without an account as their first trend. It is
 * the same for everyone that week; nothing is drawn on the device.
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
    const current = trend.data;
    body = (
      <View style={styles.content}>
        <AppText accessibilityRole="header" style={styles.heading}>
          {t("getStarted.firstTrend.heading")}
        </AppText>
        <Record />
        <View style={styles.pill}>
          <Icon color="#00E2A9" size={14} source={KIND_ICONS[current.item_type]} />
          <AppText style={styles.pillText}>
            {t(`getStarted.kind.${current.item_type}`, { count: current.item_count })}
          </AppText>
        </View>
        <AppText style={styles.trendTitle} testID="first-trend-title">
          {current.title}
        </AppText>
        <AppText style={styles.prompt}>{current.prompt}</AppText>
        <View style={styles.spacer} />
        <GetStartedButton
          label={t("getStarted.firstTrend.start")}
          onPress={() =>
            navigation.navigate("TrendBuild", { firstTrend: true, trendId: current.trend_id })
          }
          testID="first-trend-start"
        />
      </View>
    );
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

const styles = StyleSheet.create({
  content: {
    alignItems: "center",
    flex: 1,
    paddingBottom: 16,
    paddingHorizontal: 24,
    paddingTop: 12
  },
  cta: {
    alignSelf: "stretch",
    marginTop: 24
  },
  feedback: {
    gap: 12,
    padding: 24
  },
  groove: {
    borderColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    position: "absolute"
  },
  heading: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 26,
    textAlign: "center"
  },
  hole: {
    backgroundColor: "#0C0C0C",
    borderRadius: 5,
    height: 10,
    width: 10
  },
  label: {
    alignItems: "center",
    backgroundColor: "#00B587",
    borderRadius: 46,
    height: 92,
    justifyContent: "center",
    width: 92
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
    marginTop: 8,
    textAlign: "center"
  },
  record: {
    alignItems: "center",
    backgroundColor: "#121212",
    borderRadius: 125,
    boxShadow: "0 0 60px rgba(0, 226, 169, 0.18)",
    height: 250,
    justifyContent: "center",
    width: 250
  },
  recordStage: {
    alignItems: "center",
    height: 272,
    justifyContent: "center",
    marginVertical: 20,
    width: 272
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
    marginTop: 12,
    textAlign: "center"
  }
});
