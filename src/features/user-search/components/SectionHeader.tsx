import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

type Props = Readonly<{
  action?: string;
  onAction?: () => void;
  title: string;
}>;

/** A search section's title, with an optional link on the right. */
export function SectionHeader({ action, onAction, title }: Props) {
  return (
    <View style={styles.row}>
      <AppText accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {action && onAction ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onAction}>
          <AppText style={styles.action}>{action}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  row: {
    alignItems: "baseline",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 12,
    paddingHorizontal: 20,
    paddingTop: 24
  },
  title: {
    color: "#FFFFFF",
    flexShrink: 1,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 18
  }
});
