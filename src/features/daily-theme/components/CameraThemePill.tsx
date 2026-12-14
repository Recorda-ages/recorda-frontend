import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { THEME_ROW_HEIGHT } from "@/hooks/useAppLayout";
import { colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

type CameraThemePillProps = Readonly<{
  /** The theme is off for this Recorda: the row offers to bring it back. */
  removed: boolean;
  onRemove: () => void;
  onRestore: () => void;
  title: string;
}>;

/**
 * Camera row under the title: "Tema de hoje · title ×". The × takes the theme off this Recorda
 * (the composer's chip follows); the row stays, so the camera frame doesn't move, and offers
 * to undo it.
 */
export function CameraThemePill({ onRemove, onRestore, removed, title }: CameraThemePillProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.row} testID="camera-today-theme">
      {removed ? (
        <Pressable
          accessibilityLabel={t("themes.restoreA11y", { title })}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onRestore}
          style={styles.removed}
          testID="camera-theme-restore"
        >
          <AppText style={styles.removedText}>{t("themes.removed")}</AppText>
          <AppText style={styles.undo}>{t("themes.undo")}</AppText>
        </Pressable>
      ) : (
        <View accessibilityLabel={t("themes.chipA11y", { title })} accessible style={styles.pill}>
          <Icon color={colors.primary[400]} size={14} source="white-balance-sunny" />
          <AppText style={styles.kicker}>{t("themes.todayLabel")}</AppText>
          <AppText numberOfLines={1} style={styles.title}>
            {title}
          </AppText>
          <Pressable
            accessibilityLabel={t("themes.removeA11y", { title })}
            accessibilityRole="button"
            hitSlop={10}
            onPress={onRemove}
            style={styles.remove}
            testID="camera-theme-remove"
          >
            <Icon color={colors.neutrals[200]} size={14} source="close" />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  pill: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.12),
    borderColor: withOpacity(colors.primary[500], 0.33),
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing[1],
    maxWidth: "100%",
    paddingLeft: spacing[3],
    paddingRight: spacing[1],
    paddingVertical: spacing[1]
  },
  remove: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.neutrals[100], 0.12),
    borderRadius: radius.full,
    height: 22,
    justifyContent: "center",
    marginLeft: spacing[1],
    width: 22
  },
  removed: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing[2],
    paddingVertical: spacing[1]
  },
  removedText: {
    color: colors.neutrals[300],
    fontSize: 12
  },
  row: {
    alignItems: "center",
    height: THEME_ROW_HEIGHT,
    justifyContent: "flex-start",
    paddingHorizontal: spacing[4]
  },
  title: {
    color: colors.neutrals[100],
    flexShrink: 1,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  undo: {
    color: colors.primary[400],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  }
});
