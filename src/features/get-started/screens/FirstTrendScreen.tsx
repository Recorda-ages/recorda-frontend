import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { GrooveBackground } from "@/components/ui/GrooveBackground";
import { AppText, ErrorState, Loading, ScreenHeader } from "@/components/ui";
import { fontFamily } from "@/theme";

import { getStartedService } from "../api/getStartedService";
import { GetStartedButton } from "../components/GetStartedButton";
import { REVEAL_TIMING, TrendReveal, useRevealMotion } from "../components/TrendReveal";

export const FIRST_TREND_QUERY_KEY = ["get-started", "trend"] as const;

/**
 * The trend of the week, shown to someone without an account as their first trend. A record
 * spins with the needle down, then the trend lands: its name pops in, the record glows and
 * the editor opens on its own a moment later (or at once with "Do this trend"). It is the
 * same trend for everyone that week; nothing is drawn on the device.
 */
export function FirstTrendScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const motion = useRevealMotion();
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
    const firstTrend = trend.data;
    body = (
      <TrendReveal
        motion={motion}
        autoStart
        onStart={() =>
          navigation.navigate("TrendBuild", { firstTrend: true, trendId: firstTrend.trend_id })
        }
        startLabel={t("getStarted.firstTrend.start")}
        trend={firstTrend}
      />
    );
  }

  return (
    <View style={styles.screen} testID="first-trend-screen">
      <GrooveBackground
        centers={RECORD_CENTER}
        pulse={motion.pulse}
        spin={motion.spin}
        spinTurns={REVEAL_TIMING.turns}
      />
      <StatusBar style="light" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
        {header}
        {body}
      </SafeAreaView>
    </View>
  );
}

/** Where the record sits on screen: the grooves behind are centered on it. */
const RECORD_CENTER = [{ x: 0.5, y: 0.34 }] as const;

const styles = StyleSheet.create({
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
  prompt: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 300,
    textAlign: "center"
  },
  safe: {
    flex: 1
  },
  screen: {
    flex: 1
  }
});
