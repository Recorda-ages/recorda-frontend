import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, GlassBackground, ScreenHeader } from "@/components/ui";
import { DailySongCard } from "@/features/daily-song-game";
import { RankingSection } from "@/features/ranking";
import { colors, fontFamily, spacing } from "@/theme";

import { RecentSearches } from "../components/RecentSearches";
import { SuggestedProfiles } from "../components/SuggestedProfiles";
import { UserSearchResultRow } from "../components/UserSearchResultRow";
import { WeeklyTrendMakers } from "../components/WeeklyTrendMakers";
import { useRecentSearches } from "../hooks/useRecentSearches";
import { TREND_SCREEN_BACKGROUND } from "@/features/trends/utils/screen";
import { useUserSearch } from "../hooks/useUserSearch";

const SEARCH_DEBOUNCE_MS = 350;

type UserSearchScreenProps = Readonly<{
  /** The Search tab's root: no back button, nothing to go back to. */
  asTab?: boolean;
}>;

export function UserSearchScreen({ asTab = false }: UserSearchScreenProps = {}) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const recentSearches = useRecentSearches();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const search = useUserSearch(debouncedQuery);
  const isWaitingDebounce = query.trim() !== debouncedQuery;
  const hasQuery = debouncedQuery.length > 0;
  const results = hasQuery && !isWaitingDebounce ? (search.data ?? []) : [];
  const typing = query.trim().length > 0;

  const openProfile = (userId: string) =>
    navigation.navigate("UserProfile", { userId }, { pop: true });

  const top = (
    <View>
      <View style={styles.intro}>
        <AppText accessibilityRole="header" style={styles.title}>
          {t("userSearch.title")}
        </AppText>
        <AppText style={styles.subtitle}>{t("userSearch.subtitle")}</AppText>
      </View>
      <View style={styles.search}>
        <Icon color={colors.primary[300]} size={20} source="magnify" />
        <TextInput
          accessibilityLabel={t("userSearch.search")}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
          placeholder={t("userSearch.placeholder")}
          placeholderTextColor="#8EA99B"
          returnKeyType="search"
          style={styles.input}
          testID="user-search-input"
          value={query}
        />
        {typing && (isWaitingDebounce || search.isFetching) ? (
          <ActivityIndicator
            accessibilityLabel={t("userSearch.loading")}
            color={colors.primary[500]}
            size="small"
          />
        ) : null}
        {typing ? (
          <Pressable
            accessibilityLabel={t("userSearch.clearQuery")}
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => setQuery("")}
            testID="user-search-clear"
          >
            <Icon color={colors.neutrals[300]} size={18} source="close-circle" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={styles.screen} testID="user-search-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top"]} style={styles.safe}>
        {asTab ? null : (
          <ScreenHeader
            backLabel={t("userSearch.back")}
            backTestID="user-search-back-button"
            onBack={() => navigation.goBack()}
            title=""
          />
        )}

        {typing ? (
          <FlatList
            contentContainerStyle={styles.list}
            data={results}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.user_id}
            ListEmptyComponent={
              <SearchFeedback
                hasQuery={hasQuery && !isWaitingDebounce}
                isError={search.isError}
                isSuccess={search.isSuccess}
                onRetry={() => void search.refetch()}
              />
            }
            ListHeaderComponent={top}
            renderItem={({ item }) => (
              <View style={styles.resultRow}>
                <UserSearchResultRow
                  item={item}
                  onPress={(userId) => {
                    recentSearches.add({ user_id: item.user_id, username: item.username });
                    openProfile(userId);
                  }}
                />
              </View>
            )}
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.discover}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {top}
            {asTab ? <DailySongCard onPlay={() => navigation.navigate("DailySongGame")} /> : null}
            {asTab ? (
              <RankingSection
                onOpenProfile={openProfile}
                onOpenRanking={() => navigation.navigate("Ranking")}
              />
            ) : null}
            <SuggestedProfiles onOpenProfile={openProfile} />
            <WeeklyTrendMakers
              onOpenProfile={openProfile}
              onOpenTrend={(trendId) => navigation.navigate("TrendPage", { trendId })}
            />
            <RecentSearches
              onClear={recentSearches.clear}
              onOpenProfile={(item) => openProfile(item.user_id)}
              recent={recentSearches.recent}
            />
          </ScrollView>
        )}
      </SafeAreaView>
    </View>
  );
}

type SearchFeedbackProps = Readonly<{
  hasQuery: boolean;
  isError: boolean;
  isSuccess: boolean;
  onRetry: () => void;
}>;

/** Estados da lista quando ela está vazia. */
function SearchFeedback({ hasQuery, isError, isSuccess, onRetry }: SearchFeedbackProps) {
  const { t } = useTranslation();

  // Still typing: the results come once the debounce settles.
  if (!hasQuery) return null;

  if (isError) {
    return (
      <View style={styles.feedbackGroup}>
        <AppText accessibilityRole="alert" style={styles.error}>
          {t("userSearch.searchError")}
        </AppText>
        <Pressable accessibilityRole="button" onPress={onRetry}>
          <AppText color="primary">{t("userSearch.retry")}</AppText>
        </Pressable>
      </View>
    );
  }

  if (isSuccess) {
    return (
      <AppText style={styles.feedback} testID="user-search-empty">
        {t("userSearch.empty")}
      </AppText>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  discover: {
    paddingBottom: spacing[8]
  },
  error: {
    color: colors.error[200]
  },
  feedback: {
    color: colors.neutrals[200],
    paddingVertical: spacing[4],
    textAlign: "center"
  },
  feedbackGroup: {
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[4]
  },
  input: {
    color: colors.neutrals[100],
    flex: 1,
    fontFamily: fontFamily.primary.regular,
    fontSize: 15,
    minWidth: 0,
    paddingVertical: 12
  },
  intro: {
    paddingHorizontal: 20,
    paddingTop: 12
  },
  list: {
    paddingBottom: spacing[8]
  },
  resultRow: {
    paddingHorizontal: spacing[4]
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
    backgroundColor: "rgba(255,255,255,0.07)",
    borderColor: "rgba(164,255,213,0.16)",
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    marginBottom: spacing[2],
    marginHorizontal: spacing[4],
    marginTop: spacing[4],
    minHeight: 50,
    paddingHorizontal: 18
  },
  subtitle: {
    color: colors.neutrals[300],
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
  }
});
