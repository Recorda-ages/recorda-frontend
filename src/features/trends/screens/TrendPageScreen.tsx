import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import {
  GlassBackground,
  AppText,
  Button,
  ErrorState,
  Loading,
  ScreenHeader
} from "@/components/ui";
import { fontFamily, spacing } from "@/theme";

import { TrendResponseGrid } from "../components/TrendResponseGrid";
import { useTrendDetail, useTrendResponses } from "../hooks/useTrendQueries";
import { TREND_SCREEN_BACKGROUND } from "../utils/screen";

const H_PADDING = 20;

/**
 * A trend's page: its name and prompt, how many people made theirs, the posts of the people
 * you follow and then everyone's. No kicker over the title: the page itself is the trend.
 */
export function TrendPageScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, "TrendPage">>();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const detail = useTrendDetail(params.trendId);
  const all = useTrendResponses(params.trendId, "all");
  const gridWidth = width - H_PADDING * 2;

  const following = useMemo(() => detail.data?.following_responses ?? [], [detail.data]);
  const everyone = useMemo(() => {
    const followingIds = new Set(following.map((item) => item.response_id));
    return (all.data?.pages ?? [])
      .flatMap((page) => page.items)
      .filter((item) => !followingIds.has(item.response_id));
  }, [all.data, following]);

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const distanceToEnd =
      nativeEvent.contentSize.height -
      nativeEvent.layoutMeasurement.height -
      nativeEvent.contentOffset.y;
    if (distanceToEnd < 600 && all.hasNextPage && !all.isFetchingNextPage && !all.isError) {
      void all.fetchNextPage();
    }
  };

  const openResponse = (responseId: string) => navigation.navigate("TrendResponse", { responseId });

  const renderBody = () => {
    if (detail.isPending) return <Loading label={t("trends.loading")} />;
    if (detail.isError || !detail.data) {
      return (
        <View style={styles.feedback}>
          <ErrorState message={t("trends.unavailable")} />
          <Button
            label={t("feed.retry")}
            onPress={() => void detail.refetch()}
            variant="secondary"
          />
        </View>
      );
    }
    const trend = detail.data;
    const myResponseId = trend.my_response_id;

    return (
      <ScrollView
        contentContainerStyle={styles.content}
        onScroll={handleScroll}
        scrollEventThrottle={64}
        showsVerticalScrollIndicator={false}
        testID="trend-page-scroll"
      >
        <AppText accessibilityRole="header" style={styles.title}>
          {trend.title}
        </AppText>
        <AppText style={styles.prompt}>{trend.prompt}</AppText>
        <AppText style={styles.meta}>
          {t("trends.peopleMade", { count: trend.responses_count })} ·{" "}
          {t(`trends.kindCount.${trend.item_type}`, { count: trend.item_count })}
        </AppText>

        <Button
          label={myResponseId ? t("trends.seeMine") : t("trends.makeMine")}
          onPress={() =>
            myResponseId
              ? openResponse(myResponseId)
              : navigation.navigate("TrendBuild", { trendId: trend.trend_id })
          }
          style={styles.cta}
          testID="trend-page-cta"
        />

        {following.length > 0 ? (
          <View style={styles.section}>
            <AppText style={styles.sectionTitle}>{t("trends.followingResponses")}</AppText>
            <TrendResponseGrid
              onOpen={(response) => openResponse(response.response_id)}
              responses={following}
              showAuthor
              width={gridWidth}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <AppText style={styles.sectionTitle}>{t("trends.allResponses")}</AppText>
          {all.isPending ? <Loading label={t("trends.loading")} /> : null}
          {all.isError ? (
            <Button
              label={t("feed.retry")}
              onPress={() => void (all.data ? all.fetchNextPage() : all.refetch())}
              variant="secondary"
            />
          ) : null}
          {all.isSuccess && everyone.length === 0 && following.length === 0 ? (
            <AppText style={styles.empty}>{t("trends.noResponses")}</AppText>
          ) : null}
          <TrendResponseGrid
            onOpen={(response) => openResponse(response.response_id)}
            responses={everyone}
            showAuthor
            width={gridWidth}
          />
          {all.isFetchingNextPage ? <Loading label={t("feed.loadingMore")} /> : null}
        </View>
      </ScrollView>
    );
  };

  return (
    <View style={styles.screen} testID="trend-page-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top"]} style={styles.safe}>
        <ScreenHeader
          backLabel={t("trends.back")}
          onBack={() => navigation.goBack()}
          title={t("trends.label")}
        />
        {renderBody()}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing[8],
    paddingHorizontal: H_PADDING,
    paddingTop: spacing[2]
  },
  cta: {
    marginTop: spacing[4]
  },
  empty: {
    color: "#8EA99B",
    fontSize: 13,
    paddingVertical: spacing[3]
  },
  feedback: {
    gap: spacing[3],
    padding: spacing[4]
  },
  meta: {
    color: "#8EA99B",
    fontSize: 12,
    marginTop: spacing[2]
  },
  prompt: {
    color: "#C2D4CB",
    fontSize: 15,
    lineHeight: 21,
    marginTop: spacing[2]
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: TREND_SCREEN_BACKGROUND,
    flex: 1
  },
  section: {
    marginTop: spacing[6]
  },
  sectionTitle: {
    color: "#E7F2EC",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 15,
    marginBottom: spacing[3]
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.bold,
    fontSize: 28,
    lineHeight: 34
  }
});
