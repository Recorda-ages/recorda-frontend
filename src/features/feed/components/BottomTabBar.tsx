import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";

import {
  TAB_BAR_PILL_HEIGHT,
  TAB_BAR_TOP_GAP,
  tabBarBottomGap,
  useDeviceInsets
} from "@/hooks/useAppLayout";
import { colors, withOpacity } from "@/theme";

export type BottomTab = "camera" | "feed" | "profile" | "search" | "trends";

type BottomTabBarProps = {
  activeTab: BottomTab;
  onPress: (tab: BottomTab) => void;
};

/** Bar order: Home, Trends, create (center), Search and Profile. */
const TABS: BottomTab[] = ["feed", "trends", "camera", "search", "profile"];

const ICONS: Record<Exclude<BottomTab, "camera">, { active: string; idle: string }> = {
  feed: { active: "home", idle: "home-outline" },
  profile: { active: "account", idle: "account-outline" },
  search: { active: "magnify", idle: "magnify" },
  trends: { active: "view-grid", idle: "view-grid-outline" }
};

const ITEM_SIZE = 44;
const ICON_SIZE = 25;
const ACTIVE_COLOR = colors.primary[500];
const IDLE_COLOR = "#EEEEEE";
/** Same gloss as the primary buttons: green to mint. */
const CREATE_GRADIENT = ["#00D9A3", "#65F4D4", "#CAFFF1"] as const;

/**
 * Floating glass pill over a transparent band, so each screen's own background shows
 * around it. The screens inside the tabs reserve that band at their bottom.
 */
export function BottomTabBar({ activeTab, onPress }: BottomTabBarProps) {
  const { t } = useTranslation();
  const insets = useDeviceInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.band, { paddingBottom: tabBarBottomGap(insets) }]}
    >
      <LinearGradient
        accessibilityRole="tablist"
        colors={["rgba(22, 43, 36, 0.93)", "rgba(7, 21, 16, 0.95)"]}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.pill}
      >
        {TABS.map((tab) => {
          const isActive = tab === activeTab;

          if (tab === "camera") {
            return (
              <Pressable
                accessibilityLabel={t("feed.tabBar.camera")}
                accessibilityRole="button"
                hitSlop={6}
                key={tab}
                onPress={() => onPress(tab)}
                style={({ pressed }) => [styles.createShadow, pressed && styles.pressed]}
                testID="tab-bar-camera"
              >
                <LinearGradient
                  colors={CREATE_GRADIENT}
                  end={{ x: 1, y: 0.8 }}
                  start={{ x: 0, y: 0.2 }}
                  style={styles.create}
                >
                  <Icon color="#002A20" size={26} source="plus" />
                </LinearGradient>
              </Pressable>
            );
          }

          return (
            <Pressable
              accessibilityLabel={t(`feed.tabBar.${tab}`)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              hitSlop={6}
              key={tab}
              onPress={() => onPress(tab)}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              testID={`tab-bar-${tab}`}
            >
              <Icon
                color={isActive ? ACTIVE_COLOR : IDLE_COLOR}
                size={ICON_SIZE}
                source={isActive ? ICONS[tab].active : ICONS[tab].idle}
              />
            </Pressable>
          );
        })}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    alignItems: "center",
    bottom: 0,
    left: 0,
    paddingTop: TAB_BAR_TOP_GAP,
    position: "absolute",
    right: 0
  },
  create: {
    alignItems: "center",
    borderRadius: ITEM_SIZE / 2,
    height: ITEM_SIZE,
    justifyContent: "center",
    width: ITEM_SIZE
  },
  createShadow: {
    borderRadius: ITEM_SIZE / 2,
    elevation: 6,
    shadowColor: colors.primary[500],
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 10
  },
  item: {
    alignItems: "center",
    borderRadius: ITEM_SIZE / 2,
    height: ITEM_SIZE,
    justifyContent: "center",
    width: ITEM_SIZE
  },
  pill: {
    alignItems: "center",
    borderColor: withOpacity("#A4FFD5", 0.2),
    borderRadius: TAB_BAR_PILL_HEIGHT / 2,
    borderWidth: 1,
    elevation: 12,
    flexDirection: "row",
    gap: 14,
    height: TAB_BAR_PILL_HEIGHT,
    paddingHorizontal: 14,
    shadowColor: "#000000",
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.33,
    shadowRadius: 14
  },
  pressed: {
    transform: [{ scale: 0.96 }]
  }
});
