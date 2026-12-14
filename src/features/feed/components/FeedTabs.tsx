import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppText } from "@/components/ui";
import { colors, fontFamily } from "@/theme";

import type { FeedTab } from "../types";

type FeedTabsProps = {
  activeTab: FeedTab;
  onChange: (tab: FeedTab) => void;
  /** Pager position (0 = first tab, 1 = second); the indicators track it while swiping. */
  position?: Animated.Value | Animated.AnimatedInterpolation<number>;
};

// Keep the user-facing label as "Para Você" per the approved Figma. The internal tab id
// remains "geral" to match the domain/issue terminology.
export const FEED_TABS: FeedTab[] = ["geral", "following"];

export function FeedTabs({ activeTab, onChange, position }: FeedTabsProps) {
  const { t } = useTranslation();
  // The screen only switches tabs once the pager settles, so a tapped tab is highlighted
  // here meanwhile; this re-renders just the tab bar, not the feed.
  const [pressedTab, setPressedTab] = useState<FeedTab | null>(null);
  const [previousActiveTab, setPreviousActiveTab] = useState(activeTab);

  if (activeTab !== previousActiveTab) {
    setPreviousActiveTab(activeTab);
    setPressedTab(null);
  }

  const shownTab = pressedTab ?? activeTab;
  const activeIndex = FEED_TABS.indexOf(activeTab);
  const [springPosition] = useState(() => new Animated.Value(activeIndex));

  useEffect(() => {
    if (position) return;
    Animated.spring(springPosition, {
      bounciness: 0,
      speed: 14,
      toValue: activeIndex,
      useNativeDriver: true
    }).start();
  }, [activeIndex, position, springPosition]);

  const progress = position ?? springPosition;

  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {FEED_TABS.map((tab, index) => {
        const isActive = tab === shownTab;
        // 1 when the pager rests on this tab, 0 one page away: the dot fades from one tab
        // to the other as the pager moves.
        const dotOpacity = (progress as Animated.Value).interpolate({
          extrapolate: "clamp",
          inputRange: [index - 1, index, index + 1],
          outputRange: [0, 1, 0]
        });

        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            hitSlop={{ bottom: 4, top: 4 }}
            key={tab}
            onPress={() => {
              // Start the scroll before anything re-renders.
              onChange(tab);
              setPressedTab(tab === activeTab ? null : tab);
            }}
            style={styles.tab}
          >
            <AppText
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              style={[styles.label, isActive ? styles.labelActive : undefined]}
            >
              {t(`feed.tabs.${tab}`)}
            </AppText>
            <Animated.View
              style={[styles.dot, { opacity: dotOpacity }]}
              testID={`feed-tab-fill-${tab}`}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    backgroundColor: colors.primary[500],
    borderRadius: 2,
    bottom: 6,
    height: 4,
    position: "absolute",
    width: 4
  },
  label: {
    color: "#DDDDDD",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.6)",
    textShadowOffset: { height: 1, width: 0 },
    textShadowRadius: 6
  },
  labelActive: {
    color: "#FFFFFF"
  },
  tab: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44
  },
  tabs: {
    flexDirection: "row",
    gap: 22
  }
});
