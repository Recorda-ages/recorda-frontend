import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import {
  AppText,
  Button,
  ErrorState,
  GlassBackground,
  Loading,
  ScreenHeader
} from "@/components/ui";
import { colors, fontFamily, spacing } from "@/theme";

import { TrendHistoryRow } from "../components/TrendHistoryRow";
import { useTrendHistory } from "../hooks/useTrendQueries";
import type { TrendHistoryItem } from "../types";
import { TREND_SCREEN_BACKGROUND } from "../utils/screen";

/** Every trend the app has had, the one of the week first. Any of them can still be made. */
export function TrendHistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const history = useTrendHistory();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await history.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const act = (trend: TrendHistoryItem) =>
    trend.my_response_id
      ? navigation.navigate("TrendResponse", { responseId: trend.my_response_id })
      : navigation.navigate("TrendBuild", { trendId: trend.trend_id });

  let body;
  if (history.isPending) {
    body = <Loading label={t("trends.loading")} />;
  } else if (history.isError) {
    body = (
      <View style={styles.feedback}>
        <ErrorState message={t("trends.history.loadError")} />
        <Button
          label={t("feed.retry")}
          onPress={() => void history.refetch()}
          testID="trend-history-retry"
          variant="secondary"
        />
      </View>
    );
  } else {
    body = (
      <FlatList
        contentContainerStyle={styles.list}
        data={history.data.items}
        keyExtractor={(item) => item.trend_id}
        ListEmptyComponent={
          <AppText style={styles.empty} testID="trend-history-empty">
            {t("trends.history.empty")}
          </AppText>
        }
        ListHeaderComponent={
          <View style={styles.intro}>
            <AppText accessibilityRole="header" style={styles.title}>
              {t("trends.history.title")}
            </AppText>
            <AppText style={styles.subtitle}>{t("trends.history.subtitle")}</AppText>
          </View>
        }
        refreshControl={
          <RefreshControl
            onRefresh={() => void refresh()}
            refreshing={refreshing}
            tintColor={colors.primary[500]}
          />
        }
        renderItem={({ item }) => (
          <TrendHistoryRow
            onAction={() => act(item)}
            onOpen={() => navigation.navigate("TrendPage", { trendId: item.trend_id })}
            trend={item}
          />
        )}
        showsVerticalScrollIndicator={false}
        testID="trend-history-list"
      />
    );
  }

  return (
    <View style={styles.screen} testID="trend-history-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top"]} style={styles.safe}>
        <ScreenHeader
          backLabel={t("trends.back")}
          onBack={() => navigation.goBack()}
          title={t("trends.tab.title")}
        />
        {body}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    color: "#8EA99B",
    fontSize: 14,
    paddingVertical: spacing[4]
  },
  feedback: {
    gap: spacing[3],
    padding: spacing[4]
  },
  intro: {
    marginBottom: spacing[2]
  },
  list: {
    gap: 10,
    paddingBottom: spacing[8],
    paddingHorizontal: 16,
    paddingTop: spacing[2]
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: TREND_SCREEN_BACKGROUND,
    flex: 1
  },
  subtitle: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    marginTop: 4
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 28,
    letterSpacing: -0.56,
    lineHeight: 32
  }
});
