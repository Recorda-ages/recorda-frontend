import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, GlassBackground, ScreenHeader } from "@/components/ui";
import { TREND_SCREEN_BACKGROUND } from "@/features/trends/utils/screen";
import { colors, fontFamily, withOpacity } from "@/theme";

import { RankingPodium } from "../components/RankingPodium";
import { RankingRow } from "../components/RankingRow";
import { useRanking } from "../hooks/useRanking";
import type { RankingPeriod, RankingScope } from "../types";

const LIMIT = 50;
const PODIUM = 3;
const ME_ROW_SPACE = 96;
const PERIODS: readonly RankingPeriod[] = ["week", "month", "all"];
const SCOPES: readonly RankingScope[] = ["friends", "all"];

/**
 * Who posted the most Recordas: the top 3 on a podium, the rest as a list, and the
 * person's own place pinned to the bottom while the list scrolls.
 */
export function RankingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<RankingPeriod>("week");
  const [scope, setScope] = useState<RankingScope>("friends");
  const ranking = useRanking(period, scope, LIMIT);
  const openProfile = (userId: string) => navigation.navigate("UserProfile", { userId });

  const data = ranking.data;
  const meId = data?.me.user_id;

  let body = null;
  if (ranking.isError && !data) {
    body = (
      <View style={styles.feedback}>
        <AppText accessibilityRole="alert" style={styles.feedbackText}>
          {t("ranking.loadError")}
        </AppText>
        <Pressable accessibilityRole="button" onPress={() => void ranking.refetch()}>
          <AppText color="primary">{t("ranking.retry")}</AppText>
        </Pressable>
      </View>
    );
  } else if (!data) {
    body = (
      <ActivityIndicator
        accessibilityLabel={t("ranking.loading")}
        color={colors.primary[500]}
        style={styles.loading}
      />
    );
  } else if (data.entries.length === 0) {
    body = (
      <AppText style={[styles.feedback, styles.feedbackText]} testID="ranking-empty">
        {t("ranking.empty")}
      </AppText>
    );
  } else {
    body = (
      <>
        <RankingPodium entries={data.entries.slice(0, PODIUM)} onOpenProfile={openProfile} />
        <View style={styles.list}>
          {data.entries.slice(PODIUM).map((entry) => (
            <RankingRow
              key={entry.user_id}
              mine={entry.user_id === meId}
              onPress={entry.user_id === meId ? undefined : () => openProfile(entry.user_id)}
              person={entry}
              testID={`ranking-row-${entry.user_id}`}
            />
          ))}
        </View>
      </>
    );
  }

  return (
    <View style={styles.screen} testID="ranking-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <View style={{ paddingTop: insets.top }}>
        <ScreenHeader
          backLabel={t("ranking.back")}
          onBack={() => navigation.goBack()}
          title={t("ranking.title")}
        />
      </View>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + ME_ROW_SPACE }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.periods}>
          {PERIODS.map((item) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: period === item }}
              key={item}
              onPress={() => setPeriod(item)}
              style={[styles.period, period === item && styles.periodOn]}
              testID={`ranking-period-${item}`}
            >
              <AppText style={[styles.periodLabel, period === item && styles.periodLabelOn]}>
                {t(`ranking.period.${item}`)}
              </AppText>
            </Pressable>
          ))}
        </View>
        <View style={styles.scopes}>
          {SCOPES.map((item) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: scope === item }}
              key={item}
              onPress={() => setScope(item)}
              style={[styles.scope, scope === item && styles.scopeOn]}
              testID={`ranking-scope-${item}`}
            >
              <AppText style={[styles.scopeLabel, scope === item && styles.scopeLabelOn]}>
                {t(`ranking.scope.${item}`)}
              </AppText>
            </Pressable>
          ))}
        </View>
        {body}
      </ScrollView>
      {data ? (
        <View style={[styles.meDock, { bottom: insets.bottom + 12 }]}>
          <RankingRow mine person={data.me} testID="ranking-me" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  feedback: { alignItems: "center", gap: 12, paddingHorizontal: 24, paddingVertical: 40 },
  feedbackText: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    textAlign: "center"
  },
  list: {
    borderTopColor: "rgba(255,255,255,0.07)",
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 2,
    paddingHorizontal: 6,
    paddingTop: 6
  },
  loading: { paddingVertical: 60 },
  meDock: {
    backgroundColor: "#101A17",
    borderRadius: 16,
    left: 12,
    position: "absolute",
    right: 12
  },
  period: { alignItems: "center", borderRadius: 999, flex: 1, paddingVertical: 8 },
  periodLabel: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12.5
  },
  periodLabelOn: { color: colors.neutrals[900] },
  periodOn: { backgroundColor: "#EDE6D6" },
  periods: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 4,
    padding: 3
  },
  scope: {
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6
  },
  scopeLabel: {
    color: colors.neutrals[200],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12.5
  },
  scopeLabelOn: { color: colors.primary[500] },
  scopeOn: { borderColor: withOpacity(colors.primary[500], 0.8) },
  scopes: { flexDirection: "row", gap: 8, marginTop: 10, paddingHorizontal: 16 },
  screen: { backgroundColor: TREND_SCREEN_BACKGROUND, flex: 1 }
});
