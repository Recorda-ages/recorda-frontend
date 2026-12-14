import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { THEME_ROW_HEIGHT } from "@/hooks/useAppLayout";
import { colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

type TodayThemeBarProps = Readonly<{
  onPress: () => void;
  title: string;
}>;

/** Feed row under the tabs: "Tema de hoje: title · Registrar ›". Opens the camera. */
export function TodayThemeBar({ onPress, title }: TodayThemeBarProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityHint={t("themes.barHint")}
        accessibilityLabel={t("themes.chipA11y", { title })}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
        testID="feed-today-theme"
      >
        <Icon color={colors.primary[400]} size={15} source="white-balance-sunny" />
        <AppText numberOfLines={1} style={styles.text}>
          <AppText style={styles.kicker}>{t("themes.todayLabel")} </AppText>
          {title}
        </AppText>
        <AppText style={styles.action}>{t("themes.record")}</AppText>
        <Icon color={colors.primary[400]} size={16} source="chevron-right" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    color: colors.primary[400],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  bar: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.08),
    borderColor: withOpacity(colors.primary[500], 0.25),
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing[2],
    height: THEME_ROW_HEIGHT - spacing[2],
    paddingHorizontal: spacing[3]
  },
  kicker: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.regular
  },
  pressed: { opacity: 0.7 },
  row: {
    height: THEME_ROW_HEIGHT,
    justifyContent: "flex-start",
    paddingHorizontal: spacing[4]
  },
  text: {
    color: colors.neutrals[100],
    flex: 1,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  }
});
