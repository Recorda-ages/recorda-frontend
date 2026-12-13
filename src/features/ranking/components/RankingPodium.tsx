import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { AuthorAvatar } from "@/features/trends/components/AuthorAvatar";
import { colors, fontFamily, withOpacity } from "@/theme";

import type { RankingEntry } from "../types";

// Second on the left, first in the middle, third on the right.
const ORDER = [1, 0, 2] as const;
const AVATAR = [74, 58, 58] as const;
const BLOCK = [100, 70, 52] as const;

type RankingPodiumProps = Readonly<{
  entries: readonly RankingEntry[];
  onOpenProfile: (userId: string) => void;
}>;

/** The top 3 on a podium. Fewer than 3 people leave their steps empty. */
export function RankingPodium({ entries, onOpenProfile }: RankingPodiumProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.podium} testID="ranking-podium">
      {ORDER.map((index) => {
        const entry = entries[index];
        const first = index === 0;
        return (
          <View key={index} style={styles.column}>
            {entry ? (
              <Pressable
                accessibilityLabel={t("ranking.rowA11y", {
                  count: entry.recordas_count,
                  position: String(entry.position),
                  username: entry.username
                })}
                accessibilityRole="button"
                onPress={() => onOpenProfile(entry.user_id)}
                style={styles.person}
                testID={`ranking-podium-${index + 1}`}
              >
                {first ? <AppText style={styles.crown}>{t("ranking.firstPlace")}</AppText> : null}
                <View style={first ? styles.firstRing : null}>
                  <AuthorAvatar author={entry} size={AVATAR[index]} />
                </View>
                <AppText numberOfLines={1} style={styles.name}>
                  @{entry.username}
                </AppText>
                <AppText style={styles.count}>
                  {t("ranking.recordasCount", { count: entry.recordas_count })}
                </AppText>
              </Pressable>
            ) : null}
            <View style={[styles.block, first && styles.blockFirst, { height: BLOCK[index] }]}>
              <AppText style={[styles.blockLabel, first && styles.blockLabelFirst]}>
                {entry ? entry.position : index + 1}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    alignItems: "center",
    alignSelf: "stretch",
    backgroundColor: "#1E1F21",
    borderColor: "#2C2C2E",
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 8
  },
  blockFirst: {
    backgroundColor: withOpacity(colors.primary[500], 0.2),
    borderColor: withOpacity(colors.primary[500], 0.5)
  },
  blockLabel: {
    color: colors.neutrals[500],
    fontFamily: fontFamily.display.bold,
    fontSize: 26,
    lineHeight: 30
  },
  blockLabelFirst: { color: colors.primary[500] },
  column: { alignItems: "center", flex: 1, justifyContent: "flex-end", maxWidth: 112 },
  count: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.primary.regular,
    fontSize: 11.5,
    marginBottom: 8
  },
  crown: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.bold,
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 6,
    textTransform: "uppercase"
  },
  firstRing: { borderColor: colors.primary[500], borderRadius: 999, borderWidth: 3 },
  name: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13,
    marginTop: 8,
    maxWidth: 104
  },
  person: { alignItems: "center" },
  podium: {
    alignItems: "flex-end",
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    minHeight: 250,
    paddingHorizontal: 14,
    paddingTop: 16
  }
});
