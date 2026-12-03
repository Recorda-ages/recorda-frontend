import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { GlassBackground, AppText, Button, Loading } from "@/components/ui";
import { colors, fontFamily, spacing } from "@/theme";

import { useCurrentTrend } from "../hooks/useTrendQueries";
import { TREND_SCREEN_BACKGROUND } from "../utils/screen";

/** The trend of the week, shown on the first visit after it comes out. */
export function WeeklyTrendScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t, i18n } = useTranslation();
  const { data: trend, isPending } = useCurrentTrend();

  const close = () => navigation.goBack();
  const endsOn = trend?.next_trend_at
    ? new Date(trend.next_trend_at).toLocaleDateString(i18n.language, {
        day: "numeric",
        month: "long"
      })
    : null;

  return (
    <View style={styles.screen} testID="weekly-trend-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <LinearGradient
        colors={["rgba(51,232,186,0.22)", "rgba(16,26,23,0)"]}
        style={StyleSheet.absoluteFill}
      />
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
        {isPending ? <Loading label={t("trends.loading")} /> : null}
        {!isPending && !trend ? (
          <View style={styles.body}>
            <AppText style={styles.prompt}>{t("trends.unavailable")}</AppText>
          </View>
        ) : null}
        {trend ? (
          <>
            <View style={styles.body}>
              <View style={styles.kicker}>
                <Icon color={colors.primary[400]} size={16} source="fire" />
                <AppText style={styles.kickerText}>{t("trends.weekly.kicker")}</AppText>
              </View>
              <AppText accessibilityRole="header" style={styles.title}>
                {trend.title}
              </AppText>
              <AppText style={styles.prompt}>{trend.prompt}</AppText>
              <AppText style={styles.meta}>
                {t(`trends.kindCount.${trend.item_type}`, { count: trend.item_count })}
                {endsOn ? ` · ${t("trends.weekly.endsOn", { date: endsOn })}` : ""}
              </AppText>
            </View>
            <View style={styles.actions}>
              <Button
                label={trend.my_response_id ? t("trends.seeMine") : t("trends.makeMine")}
                onPress={() =>
                  trend.my_response_id
                    ? navigation.replace("TrendResponse", { responseId: trend.my_response_id })
                    : navigation.replace("TrendBuild", { trendId: trend.trend_id })
                }
                testID="weekly-trend-make"
              />
              <Button
                label={t("trends.weekly.seeResponses")}
                onPress={() => navigation.replace("TrendPage", { trendId: trend.trend_id })}
                testID="weekly-trend-see"
                variant="secondary"
              />
              <Pressable
                accessibilityRole="button"
                onPress={close}
                style={styles.later}
                testID="weekly-trend-later"
              >
                <AppText style={styles.laterText}>{t("trends.weekly.later")}</AppText>
              </Pressable>
            </View>
          </>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing[3],
    paddingBottom: spacing[4],
    paddingHorizontal: spacing[5]
  },
  body: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing[5]
  },
  close: {
    alignItems: "center",
    alignSelf: "flex-end",
    height: 44,
    justifyContent: "center",
    marginRight: spacing[2],
    width: 44
  },
  kicker: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6
  },
  kickerText: {
    color: colors.primary[400],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  later: {
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center"
  },
  laterText: {
    color: "#8EA99B",
    fontSize: 14
  },
  meta: {
    color: "#8EA99B",
    fontSize: 13,
    marginTop: spacing[4]
  },
  prompt: {
    color: "#C2D4CB",
    fontSize: 17,
    lineHeight: 24,
    marginTop: spacing[3]
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: TREND_SCREEN_BACKGROUND,
    flex: 1
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.bold,
    fontSize: 34,
    lineHeight: 40,
    marginTop: spacing[3]
  }
});
