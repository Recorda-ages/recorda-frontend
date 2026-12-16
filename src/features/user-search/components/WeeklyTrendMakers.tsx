import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { AuthorAvatar } from "@/features/trends/components/AuthorAvatar";
import { TrendTemplate } from "@/features/trends/components/TrendTemplate";
import { useCurrentTrend, useTrendResponses } from "@/features/trends/hooks/useTrendQueries";
import { toTemplateItems } from "@/features/trends/utils/toTemplateItems";
import { colors, fontFamily } from "@/theme";

import { SectionHeader } from "./SectionHeader";

const CARD_WIDTH = 104;
const MAX_CARDS = 8;

type Props = Readonly<{
  onOpenProfile: (userId: string) => void;
  onOpenTrend: (trendId: string) => void;
}>;

/** People who made the trend of the week; each card opens its author's profile. */
export function WeeklyTrendMakers({ onOpenProfile, onOpenTrend }: Props) {
  const { t } = useTranslation();
  const current = useCurrentTrend();
  const trend = current.data ?? null;
  const responses = useTrendResponses(trend?.trend_id ?? "", "all", Boolean(trend));
  const posts = (responses.data?.pages ?? []).flatMap((page) => page.items).slice(0, MAX_CARDS);

  // Trends off, nobody made it yet or it failed: the search just leaves it out.
  if (!trend || posts.length === 0) return null;

  return (
    <View testID="search-weekly-trend">
      <SectionHeader
        action={t("userSearch.seeTrend")}
        onAction={() => onOpenTrend(trend.trend_id)}
        title={t("userSearch.weeklyTrend")}
      />
      <FlatList
        contentContainerStyle={styles.list}
        data={posts}
        horizontal
        keyExtractor={(item) => item.response_id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityLabel={t("userSearch.openMakerA11y", { username: item.author.username })}
            accessibilityRole="button"
            onPress={() => onOpenProfile(item.author.user_id)}
            style={styles.item}
            testID={`search-trend-maker-${item.response_id}`}
          >
            <View style={styles.card}>
              <TrendTemplate
                itemCount={item.trend.item_count}
                itemType={item.trend.item_type}
                items={toTemplateItems(item.items)}
                layout={item.layout}
                showNames={item.show_names !== false}
                theme={item.theme}
                title={item.trend.title}
                width={CARD_WIDTH}
              />
              <View style={styles.avatar}>
                <AuthorAvatar author={item.author} ringColor="#0C1512" size={26} />
              </View>
            </View>
            <AppText numberOfLines={1} style={styles.username}>
              @{item.author.username}
            </AppText>
          </Pressable>
        )}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    bottom: 8,
    left: 8,
    position: "absolute"
  },
  card: {
    borderColor: "rgba(202,255,241,0.14)",
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden"
  },
  item: {
    width: CARD_WIDTH
  },
  list: {
    gap: 10,
    paddingHorizontal: 20
  },
  username: {
    color: colors.neutrals[200],
    fontFamily: fontFamily.primary.regular,
    fontSize: 12,
    marginTop: 6
  }
});
