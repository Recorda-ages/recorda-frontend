import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { SectionHeader } from "@/features/user-search/components/SectionHeader";
import { colors, fontFamily } from "@/theme";

import { useRanking } from "../hooks/useRanking";
import { RankingRow } from "./RankingRow";

const TOP = 3;

type RankingSectionProps = Readonly<{
  onOpenProfile: (userId: string) => void;
  onOpenRanking: () => void;
}>;

/**
 * The week's ranking among the people the user follows, on the Search tab: the top 3 and
 * the user's own place. "Ver tudo" opens the full ranking.
 */
export function RankingSection({ onOpenProfile, onOpenRanking }: RankingSectionProps) {
  const { t } = useTranslation();
  const ranking = useRanking("week", "friends", TOP);

  // Loading or failed: the search just leaves it out, like its other sections.
  if (!ranking.data) return null;

  const { entries, me } = ranking.data;
  const meInTop = entries.some((entry) => entry.user_id === me.user_id);

  return (
    <View testID="search-ranking">
      <SectionHeader
        action={t("ranking.seeAll")}
        onAction={onOpenRanking}
        title={t("ranking.sectionTitle")}
      />
      <View style={styles.card}>
        {entries.length === 0 ? (
          <AppText style={styles.empty}>{t("ranking.sectionEmpty")}</AppText>
        ) : (
          entries.map((entry) => {
            const mine = entry.user_id === me.user_id;
            return (
              <RankingRow
                key={entry.user_id}
                mine={mine}
                onPress={mine ? undefined : () => onOpenProfile(entry.user_id)}
                person={entry}
                testID={`search-ranking-row-${entry.user_id}`}
              />
            );
          })
        )}
        {meInTop ? null : <RankingRow mine person={me} testID="search-ranking-me" />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderColor: "rgba(202,255,241,0.12)",
    borderRadius: 18,
    borderWidth: 1,
    gap: 2,
    marginHorizontal: 16,
    padding: 6
  },
  empty: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 13,
    lineHeight: 19,
    padding: 12
  }
});
