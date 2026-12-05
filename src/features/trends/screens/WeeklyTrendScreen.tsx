import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, GlassBackground, Loading } from "@/components/ui";
import { GetStartedButton } from "@/features/get-started/components/GetStartedButton";
import { TrendReveal } from "@/features/get-started/components/TrendReveal";
import { fontFamily } from "@/theme";

import { useCurrentTrend } from "../hooks/useTrendQueries";

/**
 * The trend of the week, shown over the Feed on the first visit after it comes out. Same
 * spinning-record reveal as the first trend at sign-up; nothing opens on its own here.
 */
export function WeeklyTrendScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { data: trend, isPending } = useCurrentTrend();

  const close = () => navigation.goBack();

  let body;
  if (isPending) {
    body = <Loading label={t("trends.loading")} />;
  } else if (!trend) {
    body = (
      <View style={styles.feedback}>
        <AppText style={styles.message}>{t("trends.unavailable")}</AppText>
      </View>
    );
  } else {
    const mine = trend.my_response_id;
    body = (
      <TrendReveal
        onStart={() =>
          mine
            ? navigation.replace("TrendResponse", { responseId: mine })
            : navigation.replace("TrendBuild", { trendId: trend.trend_id })
        }
        secondary={
          <GetStartedButton
            label={t("trends.weekly.later")}
            onPress={close}
            testID="weekly-trend-later"
            variant="ghost"
          />
        }
        startLabel={mine ? t("trends.seeMine") : t("getStarted.firstTrend.start")}
        testIDPrefix="weekly-trend"
        trend={trend}
      />
    );
  }

  return (
    <View style={styles.screen} testID="weekly-trend-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
        <Pressable
          accessibilityLabel={t("trends.close")}
          accessibilityRole="button"
          hitSlop={10}
          onPress={close}
          style={styles.close}
          testID="weekly-trend-close"
        >
          <Icon color="#FFFFFF" size={24} source="close" />
        </Pressable>
        {body}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  close: {
    alignItems: "center",
    alignSelf: "flex-end",
    height: 44,
    justifyContent: "center",
    marginRight: 8,
    width: 44
  },
  feedback: {
    flex: 1,
    justifyContent: "center",
    padding: 24
  },
  message: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 15,
    textAlign: "center"
  },
  safe: {
    flex: 1
  },
  screen: {
    flex: 1
  }
});
