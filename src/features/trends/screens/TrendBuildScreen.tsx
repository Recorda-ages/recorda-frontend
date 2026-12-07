import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import {
  GlassBackground,
  AppText,
  Button,
  ErrorState,
  Loading,
  ScreenHeader,
  useToast
} from "@/components/ui";
import { getStartedService } from "@/features/get-started/api/getStartedService";
import { firstTrendDraft } from "@/features/get-started/state/firstTrendDraft";
import { ApiError } from "@/services/api";
import { colors, fontFamily, spacing } from "@/theme";

import { TrendTemplate } from "../components/TrendTemplate";
import { useTrendCardExport } from "../hooks/useTrendCardExport";
import { usePublishTrendResponse } from "../hooks/useTrendMutations";
import { useTrendItemSearch } from "../hooks/useTrendItemSearch";
import { useTrendDetail } from "../hooks/useTrendQueries";
import type { TrendItemType, TrendLayout, TrendPick, TrendTheme } from "../types";
import { layoutsFor, TREND_THEMES } from "../utils/layouts";
import { TREND_SCREEN_BACKGROUND } from "../utils/screen";
import { picksToTemplateItems } from "../utils/toTemplateItems";

const H_PADDING = 20;
const ITEM_TYPES: TrendItemType[] = ["ALBUM", "ARTIST", "TRACK"];
const SEARCH_DEBOUNCE_MS = 300;
/** Width the card is drawn at for export (its design size); captured at 1080x1920. */
const EXPORT_WIDTH = 360;

function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [delay, value]);
  return debounced;
}

/**
 * Making your post for a trend, in two steps: pick the items (in order), then choose the
 * theme and the layout over a live preview. Joining from someone's post starts with their
 * theme and layout and says whose post you're answering. The first trend (before having
 * an account) builds the trend of the week the same way and posts it after sign-up.
 */
export function TrendBuildScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, "TrendBuild">>();
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isFirstTrend = Boolean(params.firstTrend);
  const detail = useTrendDetail(params.trendId, !isFirstTrend);
  // Same key as the first-trend screen, so the trend it showed is reused here.
  const firstTrend = useQuery({
    enabled: isFirstTrend,
    queryFn: ({ signal }) => getStartedService.getCurrentTrend(signal),
    queryKey: ["get-started", "trend"],
    staleTime: 5 * 60_000
  });
  const source = isFirstTrend ? firstTrend : detail;
  const publish = usePublishTrendResponse(params.trendId);
  const trend = isFirstTrend ? firstTrend.data : detail.data;
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const cardExport = useTrendCardExport(cardRef);
  const itemCount = trend?.item_count ?? 1;

  const [step, setStep] = useState<"pick" | "style">("pick");
  const [picks, setPicks] = useState<(TrendPick | null)[]>([]);
  const [query, setQuery] = useState("");
  const [mixedType, setMixedType] = useState<TrendItemType>("ALBUM");
  const [theme, setTheme] = useState<TrendTheme>(params.theme ?? "DARK");
  const [layout, setLayout] = useState<TrendLayout | null>(params.layout ?? null);

  const searchType: TrendItemType =
    trend && trend.item_type !== "MIXED" ? trend.item_type : mixedType;
  const debouncedQuery = useDebounced(query, SEARCH_DEBOUNCE_MS);
  const search = useTrendItemSearch(searchType, debouncedQuery);

  const slots = Array.from({ length: itemCount }, (_, index) => picks[index] ?? null);
  const filled = slots.filter(Boolean).length;
  const complete = filled === itemCount;
  const layouts = layoutsFor(itemCount);
  const activeLayout = layout && layouts.includes(layout) ? layout : layouts[0];
  const isPicked = (pick: TrendPick) =>
    slots.some((slot) => slot?.deezerId === pick.deezerId && slot.itemType === pick.itemType);

  const togglePick = (pick: TrendPick) => {
    setPicks((current) => {
      const next = Array.from({ length: itemCount }, (_, index) => current[index] ?? null);
      const existing = next.findIndex(
        (slot) => slot?.deezerId === pick.deezerId && slot.itemType === pick.itemType
      );
      if (existing >= 0) {
        next[existing] = null;
        return next;
      }
      const empty = next.findIndex((slot) => slot === null);
      if (empty < 0) return next;
      next[empty] = pick;
      return next;
    });
  };

  const clearSlot = (index: number) =>
    setPicks((current) => current.map((slot, position) => (position === index ? null : slot)));

  const submit = () => {
    if (!trend || !complete || publish.isPending) return;
    const payload = {
      items: slots.map((slot) => ({
        deezer_id: (slot as TrendPick).deezerId,
        item_type: (slot as TrendPick).itemType
      })),
      layout: activeLayout,
      theme,
      ...(params.viaResponseId ? { via_response_id: params.viaResponseId } : {})
    };
    if (isFirstTrend) {
      // No account yet: keep the card and ask for one; it is posted right after sign-up.
      firstTrendDraft.set({
        payload,
        preview: {
          itemCount,
          itemType: trend.item_type,
          items: picksToTemplateItems(slots),
          layout: activeLayout,
          theme,
          title: trend.title
        },
        trendId: trend.trend_id
      });
      navigation.navigate("SignUpIntro");
      return;
    }
    publish.mutate(payload, {
      onError: (error) => {
        if (error instanceof ApiError && error.status === 409) {
          showToast(t("trends.errors.alreadyAnswered"));
          navigation.replace("TrendPage", { trendId: trend.trend_id });
          return;
        }
        if (error instanceof ApiError && error.status === 502) {
          showToast(t("trends.errors.musicUnavailable"));
          return;
        }
        if (error instanceof ApiError && error.status === 422) {
          showToast(t("trends.errors.invalid"));
          return;
        }
        showToast(t("trends.errors.generic"));
      },
      onSuccess: (created) => {
        showToast(t("trends.posted"));
        navigation.replace("TrendResponse", { responseId: created.response_id });
      }
    });
  };

  const header = (
    <ScreenHeader
      backLabel={t("trends.back")}
      onBack={() => (step === "style" ? setStep("pick") : navigation.goBack())}
      title={
        isFirstTrend && step === "pick"
          ? t("getStarted.firstTrend.title")
          : step === "pick"
            ? t("trends.build.pickTitle")
            : t("trends.build.styleTitle")
      }
    />
  );

  if (source.isPending || !trend) {
    return (
      <View style={styles.screen}>
        <GlassBackground />
        <SafeAreaView edges={["top"]} style={styles.safe}>
          {header}
          {source.isPending ? (
            <Loading label={t("trends.loading")} />
          ) : (
            <View style={styles.feedback}>
              <ErrorState message={t("trends.unavailable")} />
              <Button
                label={t("feed.retry")}
                onPress={() => void source.refetch()}
                variant="secondary"
              />
            </View>
          )}
        </SafeAreaView>
      </View>
    );
  }

  if (!isFirstTrend && trend.my_response_id) {
    const mine = trend.my_response_id;
    return (
      <View style={styles.screen}>
        <GlassBackground />
        <SafeAreaView edges={["top"]} style={styles.safe}>
          {header}
          <View style={styles.feedback}>
            <AppText style={styles.prompt}>{t("trends.errors.alreadyAnswered")}</AppText>
            <Button
              label={t("trends.seeMine")}
              onPress={() => navigation.replace("TrendResponse", { responseId: mine })}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const viaChip = params.viaUsername ? (
    <View style={styles.viaChip} testID="trend-build-via">
      <Icon color={colors.primary[400]} size={14} source="reply" />
      <AppText numberOfLines={1} style={styles.viaText}>
        {t("trends.build.replyingTo", { username: params.viaUsername })}
      </AppText>
    </View>
  ) : null;

  if (step === "style") {
    const previewWidth = Math.min(width - H_PADDING * 2, 280);
    return (
      <View style={styles.screen} testID="trend-build-style">
        <GlassBackground />
        <StatusBar style="light" />
        <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
          {header}
          <ScrollView contentContainerStyle={styles.styleContent}>
            {viaChip}
            <View style={styles.preview}>
              <TrendTemplate
                itemCount={itemCount}
                itemType={trend.item_type}
                items={picksToTemplateItems(slots)}
                layout={activeLayout}
                theme={theme}
                title={trend.title}
                width={previewWidth}
              />
            </View>
            <AppText style={styles.label}>{t("trends.build.theme")}</AppText>
            <View style={styles.chips}>
              {TREND_THEMES.map((option) => (
                <Chip
                  key={option}
                  label={t(`trends.themes.${option}`)}
                  onPress={() => setTheme(option)}
                  selected={theme === option}
                  testID={`trend-theme-${option}`}
                />
              ))}
            </View>
            {layouts.length > 1 ? (
              <>
                <AppText style={styles.label}>{t("trends.build.layout")}</AppText>
                <View style={styles.chips}>
                  {layouts.map((option) => (
                    <Chip
                      key={option}
                      label={t(`trends.layouts.${option}`)}
                      onPress={() => setLayout(option)}
                      selected={activeLayout === option}
                      testID={`trend-layout-${option}`}
                    />
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>
          <View
            collapsable={false}
            pointerEvents="none"
            ref={cardRef}
            style={styles.exportCard}
            testID="trend-build-export-card"
          >
            <TrendTemplate
              invite={{
                after: t("trendExport.inviteAfter"),
                before: t("trendExport.inviteBefore")
              }}
              itemCount={itemCount}
              itemType={trend.item_type}
              items={picksToTemplateItems(slots)}
              layout={activeLayout}
              theme={theme}
              title={trend.title}
              width={EXPORT_WIDTH}
            />
          </View>
          <View style={styles.footer}>
            <View style={styles.exportRow}>
              <ExportButton
                disabled={cardExport.pending !== null}
                icon="export-variant"
                label={t("trendExport.share")}
                loading={cardExport.pending === "share"}
                onPress={() => void cardExport.exportCard("share")}
                testID="trend-build-share"
              />
              <ExportButton
                disabled={cardExport.pending !== null}
                icon="download"
                label={t("trendExport.save")}
                loading={cardExport.pending === "save"}
                onPress={() => void cardExport.exportCard("save")}
                testID="trend-build-save"
              />
            </View>
            <Button
              label={t("trends.build.post")}
              loading={publish.isPending}
              onPress={submit}
              testID="trend-build-post"
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const results = search.data ?? [];
  const listHeader = (
    <View>
      {viaChip}
      <AppText style={styles.trendTitle}>{trend.title}</AppText>
      <AppText style={styles.prompt}>{trend.prompt}</AppText>
      <AppText style={styles.counter}>
        {t("trends.build.counter", { count: itemCount, filled })}
      </AppText>
      <View style={styles.slots}>
        {slots.map((slot, index) => (
          <Pressable
            accessibilityLabel={
              slot
                ? t("trends.build.removeA11y", { title: slot.title })
                : t("trends.build.emptySlotA11y", { position: index + 1 })
            }
            accessibilityRole="button"
            disabled={!slot}
            key={index}
            onPress={() => clearSlot(index)}
            style={[styles.slot, searchType === "ARTIST" ? styles.round : null]}
            testID={`trend-slot-${index}`}
          >
            {slot?.imageUrl ? (
              <Image source={slot.imageUrl} style={StyleSheet.absoluteFill} />
            ) : (
              <AppText style={styles.slotNumber}>{index + 1}</AppText>
            )}
          </Pressable>
        ))}
      </View>
      {trend.item_type === "MIXED" ? (
        <View style={styles.chips}>
          {ITEM_TYPES.map((option) => (
            <Chip
              key={option}
              label={t(`trends.itemTypes.${option}`)}
              onPress={() => setMixedType(option)}
              selected={mixedType === option}
              testID={`trend-type-${option}`}
            />
          ))}
        </View>
      ) : null}
      <View style={styles.search}>
        <Icon color={colors.neutrals[400]} size={18} source="magnify" />
        <TextInput
          accessibilityLabel={t(`trends.build.searchPlaceholder.${searchType}`)}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
          placeholder={t(`trends.build.searchPlaceholder.${searchType}`)}
          placeholderTextColor={colors.neutrals[500]}
          returnKeyType="search"
          style={styles.searchInput}
          testID="trend-build-search"
          value={query}
        />
        {search.isFetching && !search.isFetchingNextPage ? (
          <ActivityIndicator color={colors.primary[400]} size="small" />
        ) : null}
      </View>
      {search.isError ? <AppText style={styles.hint}>{t("trends.errors.search")}</AppText> : null}
      {debouncedQuery.trim() && search.isSuccess && results.length === 0 ? (
        <AppText style={styles.hint}>{t("trends.build.noResults")}</AppText>
      ) : null}
    </View>
  );

  return (
    <View style={styles.screen} testID="trend-build-pick">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
        {header}
        <FlatList
          contentContainerStyle={styles.listContent}
          data={debouncedQuery.trim() ? results : []}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => `${item.itemType}:${item.deezerId}`}
          ListFooterComponent={
            search.isFetchingNextPage ? (
              <ActivityIndicator
                color={colors.primary[400]}
                size="small"
                style={styles.moreSpinner}
                testID="trend-build-more"
              />
            ) : undefined
          }
          ListHeaderComponent={listHeader}
          onEndReached={() => {
            if (debouncedQuery.trim() && search.hasNextPage && !search.isFetchingNextPage) {
              void search.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.6}
          renderItem={({ item }) => {
            const picked = isPicked(item);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: picked }}
                disabled={!picked && complete}
                onPress={() => togglePick(item)}
                style={[styles.result, !picked && complete ? styles.disabled : null]}
                testID={`trend-result-${item.deezerId}`}
              >
                {item.imageUrl ? (
                  <Image
                    source={item.imageUrl}
                    style={[styles.resultImage, item.itemType === "ARTIST" ? styles.round : null]}
                  />
                ) : (
                  <View style={[styles.resultImage, styles.placeholder]} />
                )}
                <View style={styles.resultCopy}>
                  <AppText numberOfLines={1} style={styles.resultTitle}>
                    {item.title}
                  </AppText>
                  {item.subtitle ? (
                    <AppText numberOfLines={1} style={styles.resultSubtitle}>
                      {item.subtitle}
                    </AppText>
                  ) : null}
                </View>
                <Icon
                  color={picked ? colors.primary[400] : colors.neutrals[500]}
                  size={22}
                  source={picked ? "check-circle" : "plus-circle-outline"}
                />
              </Pressable>
            );
          }}
        />
        <View style={styles.footer}>
          <Button
            disabled={!complete}
            label={t("trends.build.next")}
            onPress={() => setStep("style")}
            testID="trend-build-next"
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

function ExportButton({
  disabled,
  icon,
  label,
  loading,
  onPress,
  testID
}: Readonly<{
  disabled: boolean;
  icon: string;
  label: string;
  loading: boolean;
  onPress: () => void;
  testID: string;
}>) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.exportButton, disabled && !loading ? styles.disabled : null]}
      testID={testID}
    >
      {loading ? (
        <ActivityIndicator color={colors.primary[400]} size="small" />
      ) : (
        <Icon color="#EAEAEA" size={18} source={icon} />
      )}
      <AppText style={styles.exportLabel}>{label}</AppText>
    </Pressable>
  );
}

function Chip({
  label,
  onPress,
  selected,
  testID
}: Readonly<{ label: string; onPress: () => void; selected: boolean; testID: string }>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipSelected : null]}
      testID={testID}
    >
      <AppText style={[styles.chipLabel, selected ? styles.chipLabelSelected : null]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  moreSpinner: {
    marginVertical: 16
  },
  chip: {
    borderColor: "rgba(202,255,241,0.24)",
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 14
  },
  chipLabel: {
    color: "#C2D4CB",
    fontSize: 13
  },
  chipLabelSelected: {
    color: "#0B1411",
    fontFamily: fontFamily.primary.semiBold
  },
  chipSelected: {
    backgroundColor: colors.primary[400],
    borderColor: colors.primary[400]
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: spacing[3]
  },
  counter: {
    color: "#8EA99B",
    fontSize: 12,
    marginTop: spacing[4]
  },
  disabled: {
    opacity: 0.4
  },
  exportButton: {
    alignItems: "center",
    backgroundColor: "#292929",
    borderRadius: 14,
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48
  },
  // Drawn at its design size outside the screen, only to be captured.
  exportCard: {
    left: -10_000,
    position: "absolute",
    top: 0
  },
  exportLabel: {
    color: "#EAEAEA",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14
  },
  exportRow: {
    flexDirection: "row",
    gap: 10
  },
  feedback: {
    gap: spacing[3],
    padding: spacing[4]
  },
  footer: {
    gap: 10,
    paddingHorizontal: H_PADDING,
    paddingVertical: spacing[3]
  },
  hint: {
    color: "#8EA99B",
    fontSize: 13,
    marginTop: spacing[3]
  },
  label: {
    color: "#E7F2EC",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14,
    marginTop: spacing[5]
  },
  listContent: {
    paddingBottom: spacing[4],
    paddingHorizontal: H_PADDING
  },
  placeholder: {
    backgroundColor: colors.neutrals[800]
  },
  preview: {
    alignItems: "center",
    alignSelf: "center",
    borderRadius: 20,
    marginTop: spacing[3],
    overflow: "hidden"
  },
  prompt: {
    color: "#C2D4CB",
    fontSize: 14,
    lineHeight: 20,
    marginTop: spacing[1]
  },
  result: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 60,
    paddingVertical: 6
  },
  resultCopy: {
    flex: 1,
    minWidth: 0
  },
  resultImage: {
    borderRadius: 6,
    height: 48,
    width: 48
  },
  resultSubtitle: {
    color: "#8EA99B",
    fontSize: 12
  },
  resultTitle: {
    color: "#FFFFFF",
    fontSize: 14
  },
  round: {
    borderRadius: 999
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: TREND_SCREEN_BACKGROUND,
    flex: 1
  },
  search: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    marginBottom: spacing[2],
    marginTop: spacing[4],
    minHeight: 44,
    paddingHorizontal: 12
  },
  searchInput: {
    color: "#FFFFFF",
    flex: 1,
    fontFamily: fontFamily.primary.regular,
    fontSize: 15,
    paddingVertical: 10
  },
  slot: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderColor: "rgba(202,255,241,0.3)",
    borderRadius: 10,
    borderStyle: "dashed",
    borderWidth: 1,
    height: 52,
    justifyContent: "center",
    overflow: "hidden",
    width: 52
  },
  slotNumber: {
    color: "#8EA99B",
    fontSize: 13
  },
  slots: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: spacing[2]
  },
  styleContent: {
    paddingBottom: spacing[4],
    paddingHorizontal: H_PADDING
  },
  trendTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.bold,
    fontSize: 22,
    marginTop: spacing[2]
  },
  viaChip: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "rgba(51,232,186,0.1)",
    borderRadius: 999,
    flexDirection: "row",
    gap: 6,
    marginTop: spacing[2],
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  viaText: {
    color: "#C2D4CB",
    flexShrink: 1,
    fontSize: 12
  }
});
