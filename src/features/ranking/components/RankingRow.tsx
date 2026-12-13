import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { AuthorAvatar } from "@/features/trends/components/AuthorAvatar";
import { colors, fontFamily, withOpacity } from "@/theme";

import type { RankingEntry, RankingMe } from "../types";

type RankingRowProps = Readonly<{
  /** The signed-in person's own row: highlighted and labelled "você". */
  mine?: boolean;
  onPress?: () => void;
  person: RankingEntry | RankingMe;
  testID?: string;
}>;

/** "▲ 2", "▼ 1" or "igual" next to the name; nothing when there is no earlier period. */
export function PositionChange({ change }: Readonly<{ change: number | null }>) {
  const { t } = useTranslation();
  if (change === null) return null;
  if (change === 0) return <AppText style={styles.same}>{t("ranking.same")}</AppText>;
  const up = change > 0;
  return (
    <AppText
      accessibilityLabel={t(up ? "ranking.upA11y" : "ranking.downA11y", {
        count: Math.abs(change)
      })}
      style={up ? styles.up : styles.down}
    >
      {t(up ? "ranking.up" : "ranking.down", { count: Math.abs(change) })}
    </AppText>
  );
}

/** One line of the ranking: place, photo, @, change and how many Recordas. */
export function RankingRow({ mine = false, onPress, person, testID }: RankingRowProps) {
  const { t } = useTranslation();
  const place = person.position === null ? "–" : String(person.position);

  return (
    <Pressable
      accessibilityLabel={t("ranking.rowA11y", {
        count: person.recordas_count,
        position: place,
        username: mine ? t("ranking.you") : person.username
      })}
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, mine && styles.mine, pressed && styles.pressed]}
      testID={testID}
    >
      <AppText style={[styles.position, mine && styles.positionMine]}>{place}</AppText>
      <AuthorAvatar author={person} size={40} />
      <View style={styles.copy}>
        <AppText numberOfLines={1} style={styles.username}>
          {mine ? t("ranking.you") : `@${person.username}`}
        </AppText>
        {person.position === null ? (
          <AppText numberOfLines={1} style={styles.detail}>
            {t("ranking.notRanked")}
          </AppText>
        ) : (
          <View style={styles.detailRow}>
            {mine ? null : (
              <AppText numberOfLines={1} style={styles.detail}>
                {person.name}
              </AppText>
            )}
            <PositionChange change={person.position_change} />
          </View>
        )}
      </View>
      <View style={styles.count}>
        <AppText style={styles.countValue}>{person.recordas_count}</AppText>
        <AppText style={styles.countLabel}>
          {t("ranking.recordas", { count: person.recordas_count })}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  copy: { flex: 1, gap: 2, minWidth: 0 },
  count: { alignItems: "flex-end" },
  countLabel: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 11
  },
  countValue: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 18,
    lineHeight: 22
  },
  detail: {
    color: colors.neutrals[400],
    flexShrink: 1,
    fontFamily: fontFamily.primary.regular,
    fontSize: 12
  },
  detailRow: { alignItems: "center", flexDirection: "row", gap: 6 },
  down: { color: colors.error[200], fontFamily: fontFamily.primary.bold, fontSize: 11 },
  mine: {
    backgroundColor: withOpacity(colors.primary[500], 0.1),
    borderColor: withOpacity(colors.primary[500], 0.35),
    borderRadius: 14,
    borderWidth: 1
  },
  position: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.display.bold,
    fontSize: 16,
    textAlign: "center",
    width: 26
  },
  positionMine: { color: colors.primary[500] },
  pressed: { opacity: 0.75 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  same: { color: colors.neutrals[400], fontFamily: fontFamily.primary.semiBold, fontSize: 11 },
  up: { color: colors.primary[500], fontFamily: fontFamily.primary.bold, fontSize: 11 },
  username: { color: "#FFFFFF", fontFamily: fontFamily.primary.semiBold, fontSize: 14 }
});
