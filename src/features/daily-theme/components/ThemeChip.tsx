import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

type ThemeChipProps = Readonly<{
  /** In the composer the chip is a checkbox; on cards it's just a label. */
  onToggle?: () => void;
  selected?: boolean;
  testID?: string;
  title: string;
}>;

/** "Tema do dia · title": checked in the composer by default, and shown on Recordas that answer it. */
export function ThemeChip({ onToggle, selected = true, testID, title }: ThemeChipProps) {
  const { t } = useTranslation();
  const content = (
    <>
      <Icon
        color={selected ? colors.primary[400] : colors.neutrals[400]}
        size={14}
        source={
          onToggle
            ? selected
              ? "checkbox-marked-circle"
              : "checkbox-blank-circle-outline"
            : "white-balance-sunny"
        }
      />
      <AppText style={styles.kicker}>{t("themes.today")}</AppText>
      <AppText numberOfLines={1} style={[styles.title, !selected && styles.off]}>
        · {title}
      </AppText>
    </>
  );

  if (!onToggle) {
    return (
      <View
        accessibilityLabel={t("themes.chipA11y", { title })}
        style={[styles.chip, styles.static]}
        testID={testID}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityHint={t("themes.toggleHint")}
      accessibilityLabel={t("themes.chipA11y", { title })}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      hitSlop={6}
      onPress={onToggle}
      style={[styles.chip, selected ? styles.selected : styles.unselected]}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 999,
    flexDirection: "row",
    gap: 4,
    maxWidth: "100%",
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  kicker: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 11
  },
  off: {
    color: colors.neutrals[400],
    textDecorationLine: "line-through"
  },
  selected: {
    backgroundColor: "rgba(51,232,186,0.14)",
    borderColor: "rgba(51,232,186,0.5)",
    borderWidth: 1
  },
  static: {
    backgroundColor: "rgba(51,232,186,0.12)",
    paddingVertical: 3
  },
  title: {
    color: "#E7F2EC",
    flexShrink: 1,
    fontSize: 11
  },
  unselected: {
    borderColor: "rgba(255,255,255,0.18)",
    borderWidth: 1
  }
});
