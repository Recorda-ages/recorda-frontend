import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, ErrorState, GlassBackground, Loading } from "@/components/ui";
import { GetStartedButton } from "@/features/get-started/components/GetStartedButton";
import { useWelcomeCovers } from "@/features/get-started/hooks/useWelcomeCovers";
import { colors, fontFamily } from "@/theme";

import { AuthorAvatar } from "../components/AuthorAvatar";
import { TrendCountdown } from "../components/TrendCountdown";
import { TrendHistoryRow } from "../components/TrendHistoryRow";
import { type TemplateItem, TrendTemplate } from "../components/TrendTemplate";
import { useCurrentTrend, useTrendHistory, useTrendResponses } from "../hooks/useTrendQueries";
import type { CurrentTrend, TrendHistoryItem, TrendResponse } from "../types";
import { toTemplateItems } from "../utils/toTemplateItems";
import { TREND_SCREEN_BACKGROUND } from "../utils/screen";

const H_PADDING = 20;
const FAN_CARD_WIDTH = 132;
const STRIP_CARD_WIDTH = 132;
const STRIP_SIZE = 10;
const PAST_PREVIEW = 4;
const FAN_ANGLES = [-12, 0, 12];
const FAN_OFFSETS = [-86, 0, 86];
const CARD_BG = "#0C1512";

/**
 * The Trends tab: the trend of the week up front, with a fan of what people made, the
 * button to make yours and who you follow that already did; then a strip of the latest
 * posts on it, and the trends that came before, which can all still be made. Every post
 * opens on the trend screens of the root stack.
 */
export function TrendsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const current = useCurrentTrend();
  const trend = current.data ?? null;
  const responses = useTrendResponses(trend?.trend_id ?? "", "all", Boolean(trend));
  const history = useTrendHistory(Boolean(trend));
  const [refreshing, setRefreshing] = useState(false);

  const recent = useMemo(
    () => (responses.data?.pages ?? []).flatMap((page) => page.items).slice(0, STRIP_SIZE),
    [responses.data]
  );
  const past = useMemo(
    () => (history.data?.items ?? []).filter((item) => !item.is_current),
    [history.data]
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        current.refetch(),
        trend ? responses.refetch() : null,
        trend ? history.refetch() : null
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const openResponse = (responseId: string) => navigation.navigate("TrendResponse", { responseId });
  const openTrend = (trendId: string) => navigation.navigate("TrendPage", { trendId });
  const makeOrSee = (item: TrendHistoryItem) =>
    item.my_response_id
      ? openResponse(item.my_response_id)
      : navigation.navigate("TrendBuild", { trendId: item.trend_id });

  let body;
  if (current.isPending) {
    body = <Loading label={t("trends.loading")} />;
  } else if (current.isError) {
    body = (
      <View style={styles.feedback}>
        <ErrorState message={t("trends.tab.loadError")} />
        <GetStartedButton
          label={t("feed.retry")}
          onPress={() => void current.refetch()}
          testID="trends-retry"
          variant="secondary"
        />
      </View>
    );
  } else if (!trend) {
    body = (
      <View style={styles.feedback} testID="trends-off">
        <AppText style={styles.emptyTitle}>{t("trends.tab.offTitle")}</AppText>
        <AppText style={styles.muted}>{t("trends.tab.offBody")}</AppText>
      </View>
    );
  } else {
    body = (
      <>
        <WeeklyCard
          onMake={() =>
            trend.my_response_id
              ? openResponse(trend.my_response_id)
              : navigation.navigate("TrendBuild", { trendId: trend.trend_id })
          }
          onNextTrend={() => void current.refetch()}
          onOpenTrend={() => openTrend(trend.trend_id)}
          recent={recent}
          trend={trend}
        />

        <Pressable
          accessibilityHint={t("trends.tab.seeAllHint")}
          accessibilityRole="button"
          onPress={() => openTrend(trend.trend_id)}
          style={styles.sectionHead}
          testID="trends-creating-header"
        >
          <View style={styles.sectionCopy}>
            <AppText accessibilityRole="header" style={styles.sectionTitle}>
              {t("trends.tab.creatingTitle")}
            </AppText>
            <AppText style={styles.sectionSubtitle}>{t("trends.tab.creatingSubtitle")}</AppText>
          </View>
          <Icon color={colors.neutrals[300]} size={22} source="chevron-right" />
        </Pressable>

        {responses.isPending ? <Loading label={t("trends.loading")} /> : null}
        {responses.isError ? (
          <GetStartedButton
            label={t("feed.retry")}
            onPress={() => void responses.refetch()}
            style={styles.inlineRetry}
            testID="trends-responses-retry"
            variant="secondary"
          />
        ) : null}
        {responses.isSuccess && recent.length === 0 ? (
          <AppText style={[styles.muted, styles.padded]} testID="trends-no-responses">
            {t("trends.tab.noResponses")}
          </AppText>
        ) : null}
        {recent.length > 0 ? (
          <FlatList
            contentContainerStyle={styles.strip}
            data={recent}
            horizontal
            keyExtractor={(item) => item.response_id}
            renderItem={({ item }) => (
              <StripCard onPress={() => openResponse(item.response_id)} response={item} />
            )}
            showsHorizontalScrollIndicator={false}
            testID="trends-creating-strip"
          />
        ) : null}

        {past.length > 0 ? (
          <>
            <Pressable
              accessibilityHint={t("trends.history.seeAllHint")}
              accessibilityRole="button"
              onPress={() => navigation.navigate("TrendHistory")}
              style={styles.sectionHead}
              testID="trends-past-header"
            >
              <View style={styles.sectionCopy}>
                <AppText accessibilityRole="header" style={styles.sectionTitle}>
                  {t("trends.history.sectionTitle")}
                </AppText>
                <AppText style={styles.sectionSubtitle}>
                  {t("trends.history.sectionSubtitle")}
                </AppText>
              </View>
              <AppText style={styles.seeAll}>{t("trends.history.seeAll")}</AppText>
              <Icon color={colors.neutrals[300]} size={22} source="chevron-right" />
            </Pressable>
            <View style={styles.past} testID="trends-past-list">
              {past.slice(0, PAST_PREVIEW).map((item) => (
                <TrendHistoryRow
                  key={item.trend_id}
                  onAction={() => makeOrSee(item)}
                  onOpen={() => openTrend(item.trend_id)}
                  trend={item}
                />
              ))}
              {past.length > PAST_PREVIEW ? (
                <GetStartedButton
                  label={t("trends.history.seeAllCount", { count: past.length })}
                  onPress={() => navigation.navigate("TrendHistory")}
                  testID="trends-past-all"
                  variant="secondary"
                />
              ) : null}
            </View>
          </>
        ) : null}
      </>
    );
  }

  return (
    <View style={styles.screen} testID="trends-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top"]} style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              onRefresh={() => void refresh()}
              refreshing={refreshing}
              tintColor={colors.primary[500]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <AppText accessibilityRole="header" style={styles.title}>
              {t("trends.tab.title")}
            </AppText>
            <AppText style={styles.subtitle}>{t("trends.tab.subtitle")}</AppText>
          </View>
          {body}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

type WeeklyCardProps = Readonly<{
  onMake: () => void;
  onNextTrend: () => void;
  onOpenTrend: () => void;
  recent: TrendResponse[];
  trend: CurrentTrend;
}>;

function WeeklyCard({ onMake, onNextTrend, onOpenTrend, recent, trend }: WeeklyCardProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  // People you follow first, then anyone; three cards make the fan.
  const fan = useMemo(() => {
    const seen = new Set<string>();
    return [...trend.following_responses, ...recent]
      .filter((item) => !seen.has(item.response_id) && Boolean(seen.add(item.response_id)))
      .slice(0, 3);
  }, [recent, trend.following_responses]);
  const faces = trend.following_responses.slice(0, 3);
  const covers = useWelcomeCovers();
  // Nobody has answered yet: the template shows filled with real covers, so it asks to be
  // made rather than looking blank. Each week takes a different stretch of covers.
  const sample = useMemo(
    () => sampleItems(covers, trend.item_count, trend.item_type, trend.trend_id),
    [covers, trend.item_count, trend.item_type, trend.trend_id]
  );
  const cardWidth = Math.min(FAN_CARD_WIDTH, Math.floor((width - H_PADDING * 2) / 2.6));

  return (
    <View style={styles.weekly} testID="trends-weekly-card">
      <View style={styles.kickerRow}>
        <AppText style={styles.kicker}>{t("trends.weekly.kicker")}</AppText>
        <TrendCountdown
          onElapsed={onNextTrend}
          target={trend.next_trend_at}
          testID="trends-countdown"
        />
      </View>

      <Pressable
        accessibilityLabel={t("trends.openTrendA11y", { title: trend.title })}
        accessibilityRole="button"
        onPress={onOpenTrend}
        style={[styles.fan, { height: Math.round((cardWidth * 16) / 9) + 24 }]}
        testID="trends-weekly-fan"
      >
        {fan.length === 0 ? (
          <View style={styles.fanCard} testID="trends-weekly-sample">
            <TrendTemplate
              itemCount={trend.item_count}
              itemType={trend.item_type}
              items={sample}
              layout="GRID"
              theme="DARK"
              title={trend.title}
              width={cardWidth}
            />
          </View>
        ) : (
          orderForFan(fan).map(({ index, response }) => (
            <View
              key={response.response_id}
              style={[
                styles.fanCard,
                styles.fanCardAbsolute,
                {
                  transform: [
                    { translateX: FAN_OFFSETS[index] * (cardWidth / FAN_CARD_WIDTH) },
                    { translateY: index === 1 ? 0 : 10 },
                    { rotate: `${FAN_ANGLES[index]}deg` }
                  ],
                  zIndex: index === 1 ? 2 : 1
                }
              ]}
            >
              <TrendTemplate
                itemCount={response.trend.item_count}
                itemType={response.trend.item_type}
                items={toTemplateItems(response.items)}
                layout={response.layout}
                showNames={response.show_names !== false}
                theme={response.theme}
                title={response.trend.title}
                width={cardWidth}
              />
            </View>
          ))
        )}
      </Pressable>

      <AppText accessibilityRole="header" style={styles.trendTitle}>
        {trend.title}
      </AppText>
      <AppText style={styles.prompt}>{trend.prompt}</AppText>

      <View style={styles.actions}>
        <GetStartedButton
          label={trend.my_response_id ? t("trends.tab.seeMine") : t("trends.tab.makeMine")}
          onPress={onMake}
          style={styles.make}
          testID="trends-make"
        />
        {faces.length > 0 ? (
          <Pressable
            accessibilityLabel={t("trends.tab.followingMade", { count: faces.length })}
            accessibilityRole="button"
            hitSlop={6}
            onPress={onOpenTrend}
            style={styles.faces}
            testID="trends-following"
          >
            {faces.map((item, index) => (
              <View key={item.response_id} style={index > 0 ? styles.faceOverlap : null}>
                <AuthorAvatar author={item.author} ringColor={CARD_BG} size={34} />
              </View>
            ))}
            <Icon color={colors.neutrals[300]} size={20} source="chevron-right" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Sample picks for the empty weekly card: covers only, no titles to read as someone's choice. */
function sampleItems(
  covers: string[],
  count: number,
  itemType: CurrentTrend["item_type"],
  seed: string
): TemplateItem[] {
  if (covers.length < count) return [];
  let offset = 0;
  for (const char of seed) offset = (offset * 31 + char.charCodeAt(0)) % covers.length;
  return Array.from({ length: count }, (_, index) => ({
    imageUrl: covers[(offset + index) % covers.length],
    itemType: itemType === "MIXED" ? "ALBUM" : itemType,
    subtitle: null,
    title: ""
  }));
}

/** The fan's slots (0 left, 1 middle, 2 right), side cards first so the middle one is on top. */
function orderForFan(fan: TrendResponse[]) {
  if (fan.length === 1) return [{ index: 1, response: fan[0] }];
  if (fan.length === 2) {
    return [
      { index: 0, response: fan[1] },
      { index: 1, response: fan[0] }
    ];
  }
  return [
    { index: 0, response: fan[1] },
    { index: 2, response: fan[2] },
    { index: 1, response: fan[0] }
  ];
}

function StripCard({
  onPress,
  response
}: Readonly<{ onPress: () => void; response: TrendResponse }>) {
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityLabel={t("trends.openResponseA11y", {
        title: response.trend.title,
        username: response.author.username
      })}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.stripItem}
      testID={`trends-strip-${response.response_id}`}
    >
      <View style={styles.stripCard}>
        <TrendTemplate
          itemCount={response.trend.item_count}
          itemType={response.trend.item_type}
          items={toTemplateItems(response.items)}
          layout={response.layout}
          showNames={response.show_names !== false}
          theme={response.theme}
          title={response.trend.title}
          width={STRIP_CARD_WIDTH}
        />
      </View>
      <View style={styles.byline}>
        <AuthorAvatar author={response.author} size={22} />
        <AppText numberOfLines={1} style={styles.bylineText}>
          @{response.author.username}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    marginTop: 18
  },
  byline: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    marginTop: 8
  },
  bylineText: {
    color: "#C9D6D0",
    flexShrink: 1,
    fontFamily: fontFamily.primary.regular,
    fontSize: 12
  },
  content: {
    paddingBottom: 32
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 22
  },
  faceOverlap: {
    marginLeft: -10
  },
  faces: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 44
  },
  fan: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    marginTop: 14
  },
  fanCard: {
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 14,
    borderWidth: 1,
    boxShadow: "0 14px 30px rgba(0,0,0,0.5)",
    overflow: "hidden"
  },
  fanCardAbsolute: {
    position: "absolute"
  },
  feedback: {
    gap: 12,
    paddingHorizontal: H_PADDING,
    paddingTop: 24
  },
  header: {
    paddingBottom: 18,
    paddingHorizontal: H_PADDING,
    paddingTop: 12
  },
  inlineRetry: {
    marginHorizontal: H_PADDING
  },
  kicker: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  kickerRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  make: {
    flex: 1
  },
  muted: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    lineHeight: 20
  },
  past: {
    gap: 10,
    paddingHorizontal: 14
  },
  padded: {
    paddingHorizontal: H_PADDING
  },
  prompt: {
    color: "#BFC9C4",
    fontFamily: fontFamily.primary.regular,
    fontSize: 14.5,
    lineHeight: 20,
    marginTop: 8
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: TREND_SCREEN_BACKGROUND,
    flex: 1
  },
  sectionCopy: {
    flex: 1
  },
  sectionHead: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
    marginTop: 30,
    paddingHorizontal: H_PADDING
  },
  seeAll: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  sectionSubtitle: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 13,
    marginTop: 3
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 18
  },
  strip: {
    gap: 12,
    paddingHorizontal: H_PADDING
  },
  stripCard: {
    borderColor: "rgba(202,255,241,0.14)",
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden"
  },
  stripItem: {
    width: STRIP_CARD_WIDTH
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
    fontSize: 32,
    letterSpacing: -0.64,
    lineHeight: 36
  },
  trendTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 26,
    letterSpacing: -0.52,
    lineHeight: 30
  },
  weekly: {
    backgroundColor: "rgba(12,21,18,0.82)",
    borderColor: "rgba(164,255,213,0.14)",
    borderRadius: 26,
    borderWidth: 1,
    marginHorizontal: 14,
    overflow: "hidden",
    padding: 18
  }
});
