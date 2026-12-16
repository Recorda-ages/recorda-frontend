import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { SCREEN_TOP_BAR_HEIGHT } from "@/hooks/useAppLayout";
import { baseColors, colors, fontFamily, withOpacity } from "@/theme";

const MAX_BADGE = 99;
const BUTTON_SIZE = 40;

type FeedHeaderProps = Readonly<{
  /** Shown on the left: the button to make the trend of the week. */
  leading?: ReactNode;
  onNotificationsPress: () => void;
  /** The feed tabs, centered in the bar. */
  tabs: ReactNode;
  unreadCount: number;
}>;

/**
 * Feed top bar: the tabs centered, the trend button (when there is a trend) on the left and
 * notifications on the right. Search is a tab of its own.
 */
export function FeedHeader({ leading, onNotificationsPress, tabs, unreadCount }: FeedHeaderProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.header}>
      {leading ? <View style={styles.left}>{leading}</View> : null}
      {tabs}
      <Pressable
        accessibilityLabel={
          unreadCount > 0
            ? t("feed.notificationsUnread", { count: unreadCount })
            : t("feed.notifications")
        }
        accessibilityRole="button"
        hitSlop={4}
        onPress={onNotificationsPress}
        style={[styles.button, styles.right]}
        testID="feed-notifications-button"
      >
        <Icon color={colors.neutrals[100]} size={22} source="bell-outline" />
        {unreadCount > 0 ? (
          <View style={styles.badge} testID="feed-notifications-badge">
            <AppText style={styles.badgeLabel}>
              {unreadCount > MAX_BADGE ? `${MAX_BADGE}+` : unreadCount}
            </AppText>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: 8,
    height: 16,
    justifyContent: "center",
    minWidth: 16,
    paddingHorizontal: 3,
    position: "absolute",
    right: 2,
    top: 2
  },
  badgeLabel: {
    color: baseColors.black,
    fontFamily: fontFamily.primary.bold,
    fontSize: 10
  },
  button: {
    alignItems: "center",
    backgroundColor: withOpacity(baseColors.white, 0.024),
    borderRadius: BUTTON_SIZE / 2,
    height: BUTTON_SIZE,
    justifyContent: "center",
    position: "absolute",
    width: BUTTON_SIZE
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    height: SCREEN_TOP_BAR_HEIGHT,
    justifyContent: "center",
    marginHorizontal: 16
  },
  left: {
    left: 0,
    position: "absolute"
  },
  right: {
    right: 0
  }
});
