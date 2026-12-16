import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppText } from "@/components/ui";

import type { TrendResponse } from "../types";
import { toTemplateItems } from "../utils/toTemplateItems";
import { TrendTemplate } from "./TrendTemplate";

const GAP = 10;

type TrendResponseGridProps = Readonly<{
  onOpen: (response: TrendResponse) => void;
  responses: TrendResponse[];
  /** Shows "@author" under each card (trend page); the profile tab leaves it out. */
  showAuthor?: boolean;
  /** Shows the trend's name under each card (profile tab). */
  showTrendTitle?: boolean;
  width: number;
}>;

/** Trend posts as a two-column grid of small cards. */
export function TrendResponseGrid({
  onOpen,
  responses,
  showAuthor = false,
  showTrendTitle = false,
  width
}: TrendResponseGridProps) {
  const { t } = useTranslation();
  const cardWidth = Math.floor((width - GAP) / 2);

  return (
    <View style={[styles.grid, { width }]}>
      {responses.map((response) => (
        <Pressable
          accessibilityLabel={t("trends.openResponseA11y", {
            title: response.trend.title,
            username: response.author.username
          })}
          accessibilityRole="button"
          key={response.response_id}
          onPress={() => onOpen(response)}
          style={[styles.cell, { width: cardWidth }]}
          testID={`trend-grid-${response.response_id}`}
        >
          <View style={styles.card}>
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
          {showAuthor ? (
            <AppText numberOfLines={1} style={styles.caption}>
              @{response.author.username}
            </AppText>
          ) : null}
          {showTrendTitle ? (
            <AppText numberOfLines={1} style={styles.caption}>
              {response.trend.title}
            </AppText>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  caption: {
    color: "#B4CDC0",
    fontSize: 11,
    marginTop: 6
  },
  card: {
    borderColor: "rgba(202,255,241,0.14)",
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden"
  },
  cell: {
    marginBottom: 14
  },
  grid: {
    columnGap: GAP,
    flexDirection: "row",
    flexWrap: "wrap"
  }
});
