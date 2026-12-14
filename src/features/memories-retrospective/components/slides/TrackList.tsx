import { Animated, StyleSheet } from "react-native";

import { AppText } from "@/components/ui";
import { baseColors, colors, fontFamily, spacing, withOpacity } from "@/theme";

import { useEntrance, writeStyle } from "./useEntrance";

export type TrackListRow = Readonly<{ detail: string; key: string; name: string }>;

/** A ranking written as a record's tracklist: number, name, count, one row after another. */
export function TrackList({ rows }: Readonly<{ rows: readonly TrackListRow[] }>) {
  const entrance = useEntrance(rows.length, { delay: 260, duration: 520, stagger: 140 });

  return (
    <Animated.View style={styles.list}>
      {rows.map((row, index) => (
        <Animated.View
          key={row.key}
          style={[
            styles.row,
            index === rows.length - 1 && styles.last,
            writeStyle(entrance(index))
          ]}
        >
          <AppText style={styles.number}>{String(index + 1).padStart(2, "0")}</AppText>
          <AppText numberOfLines={1} style={styles.name}>
            {row.name}
          </AppText>
          <AppText style={styles.detail}>{row.detail}</AppText>
        </Animated.View>
      ))}
    </Animated.View>
  );
}

const line = withOpacity("#EDE6D6", 0.15);

const styles = StyleSheet.create({
  detail: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12,
    fontVariant: ["tabular-nums"]
  },
  last: {
    borderBottomColor: line,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  list: {
    marginTop: spacing[2]
  },
  name: {
    color: baseColors.white,
    flex: 1,
    fontFamily: fontFamily.display.bold,
    fontSize: 20,
    letterSpacing: -0.3
  },
  number: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.bold,
    fontSize: 12,
    letterSpacing: 1,
    width: 24
  },
  row: {
    alignItems: "baseline",
    borderTopColor: line,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing[3],
    paddingVertical: 11
  }
});
