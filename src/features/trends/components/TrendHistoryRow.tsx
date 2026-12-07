import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";
import { deezerImageAtSize } from "@/utils/deezerImage";

import type { TrendHistoryItem } from "../types";

const COVER_SIZE = 56;
const COVER_ANGLES = [-8, 0, 8];

type Props = Readonly<{
  /** Makes the trend, or opens your post on it when you already made it. */
  onAction: () => void;
  /** Opens the trend's page. */
  onOpen: () => void;
  trend: TrendHistoryItem;
}>;

/** Monday "YYYY-MM-DD" as a local date, so no timezone moves it to Sunday. */
export function weekDate(value: string, language: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(language, {
    day: "numeric",
    month: "short"
  });
}

/** One trend in the list of every trend: covers of what people made, name, week and action. */
export function TrendHistoryRow({ onAction, onOpen, trend }: Props) {
  const { i18n, t } = useTranslation();
  const date = weekDate(trend.last_week_start, i18n.language);
  const covers = trend.preview_images.slice(0, 3);
  const made = Boolean(trend.my_response_id);

  return (
    <Pressable
      accessibilityLabel={t("trends.history.rowA11y", { date, title: trend.title })}
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
      testID={`trend-history-${trend.trend_id}`}
    >
      <View style={styles.covers}>
        {covers.length === 0 ? (
          <View style={[styles.cover, styles.placeholder]}>
            <Icon color={colors.primary[300]} size={24} source="music-box-multiple-outline" />
          </View>
        ) : (
          covers.map((url, index) => (
            <Image
              contentFit="cover"
              key={`${url}-${index}`}
              source={{ uri: deezerImageAtSize(url, 250) }}
              style={[
                styles.cover,
                styles.coverAbsolute,
                {
                  transform: [
                    { translateX: covers.length === 1 ? 0 : (index - 1) * 6 },
                    { rotate: `${covers.length === 1 ? 0 : COVER_ANGLES[index]}deg` }
                  ],
                  zIndex: index === 1 ? 2 : 1
                }
              ]}
            />
          ))
        )}
      </View>

      <View style={styles.copy}>
        <View style={styles.tags}>
          {trend.is_current ? (
            <AppText style={[styles.tag, styles.tagCurrent]}>{t("trends.history.current")}</AppText>
          ) : (
            <AppText style={styles.week}>{t("trends.history.week", { date })}</AppText>
          )}
          {made ? (
            <View style={styles.done}>
              <Icon color={colors.primary[300]} size={13} source="check" />
              <AppText style={styles.doneText}>{t("trends.history.done")}</AppText>
            </View>
          ) : null}
        </View>
        <AppText numberOfLines={2} style={styles.title}>
          {trend.title}
        </AppText>
        <AppText numberOfLines={1} style={styles.meta}>
          {t("trends.peopleMade", { count: trend.responses_count })} ·{" "}
          {t(`trends.kindCount.${trend.item_type}`, { count: trend.item_count })}
        </AppText>
      </View>

      <Pressable
        accessibilityLabel={
          made
            ? t("trends.history.seeMineA11y", { title: trend.title })
            : t("trends.history.makeA11y", { title: trend.title })
        }
        accessibilityRole="button"
        hitSlop={8}
        onPress={onAction}
        style={[styles.action, made ? styles.actionGhost : null]}
        testID={`trend-history-action-${trend.trend_id}`}
      >
        <AppText style={[styles.actionText, made ? styles.actionGhostText : null]}>
          {made ? t("trends.history.see") : t("trends.history.make")}
        </AppText>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: {
    alignItems: "center",
    backgroundColor: colors.primary[400],
    borderRadius: 999,
    justifyContent: "center",
    minHeight: 36,
    minWidth: 64,
    paddingHorizontal: 14
  },
  actionGhost: {
    backgroundColor: "transparent",
    borderColor: "rgba(202,255,241,0.28)",
    borderWidth: 1
  },
  actionGhostText: {
    color: "#E7F2EC"
  },
  actionText: {
    color: "#0C1512",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  copy: {
    flex: 1,
    gap: 3
  },
  cover: {
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 8,
    borderWidth: 1,
    height: COVER_SIZE,
    width: COVER_SIZE
  },
  coverAbsolute: {
    position: "absolute"
  },
  covers: {
    alignItems: "center",
    height: COVER_SIZE + 8,
    justifyContent: "center",
    width: COVER_SIZE + 14
  },
  done: {
    alignItems: "center",
    flexDirection: "row",
    gap: 2
  },
  doneText: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  meta: {
    color: "#8EA99B",
    fontFamily: fontFamily.primary.regular,
    fontSize: 12
  },
  placeholder: {
    alignItems: "center",
    backgroundColor: "rgba(51,232,186,0.10)",
    justifyContent: "center"
  },
  pressed: {
    opacity: 0.7
  },
  row: {
    alignItems: "center",
    backgroundColor: "rgba(12,21,18,0.82)",
    borderColor: "rgba(164,255,213,0.12)",
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12
  },
  tag: {
    borderRadius: 999,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 11,
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  tagCurrent: {
    backgroundColor: "rgba(51,232,186,0.18)",
    color: colors.primary[300]
  },
  tags: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 16,
    lineHeight: 20
  },
  week: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 12
  }
});
