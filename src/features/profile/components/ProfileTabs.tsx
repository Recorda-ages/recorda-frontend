import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppText } from "@/components/ui";
import { colors, fontFamily, spacing } from "@/theme";

export type ProfileTab = "recordas" | "trends" | "metrics" | "calendar";

type ProfileTabsProps = Readonly<{
  activeTab: ProfileTab;
  onChange: (tab: ProfileTab) => void;
  /** Content of the Recordas tab. Left out, the tab renders nothing under the bar. */
  recordasContent?: ReactNode;
  /** Content of the Metrics tab. Left out, the tab shows a translated "coming soon". */
  metricsContent?: ReactNode;
  /** Content of the Calendar tab. Left out, the tab shows a translated "coming soon". */
  calendarContent?: ReactNode;
  /** Content of the Trends tab. Left out, the tab isn't shown at all. */
  trendsContent?: ReactNode;
}>;

const SLIDE_DISTANCE = 48;
const SLIDE_DURATION = 260;

const ALL_TABS: { key: ProfileTab; labelKey: `profile.tabs.${ProfileTab}` }[] = [
  { key: "recordas", labelKey: "profile.tabs.recordas" },
  { key: "trends", labelKey: "profile.tabs.trends" },
  { key: "metrics", labelKey: "profile.tabs.metrics" },
  { key: "calendar", labelKey: "profile.tabs.calendar" }
];

/**
 * The tab bar, plus the content of Metrics and Calendar through `metricsContent` and
 * `calendarContent`. The Recordas tab's content (the grid) stays with the screen.
 */
export function ProfileTabs({
  activeTab,
  calendarContent,
  metricsContent,
  onChange,
  recordasContent,
  trendsContent
}: ProfileTabsProps) {
  const { t } = useTranslation();
  const hasTrends = trendsContent !== undefined;
  const TABS = ALL_TABS.filter((tab) => tab.key !== "trends" || hasTrends);
  const activeIndex = TABS.findIndex((tab) => tab.key === activeTab);
  const [slide] = useState(() => new Animated.Value(1));
  const [direction] = useState(() => new Animated.Value(1));
  const [offset] = useState(() =>
    Animated.multiply(
      direction,
      slide.interpolate({ inputRange: [0, 1], outputRange: [SLIDE_DISTANCE, 0] })
    )
  );
  const previousIndex = useRef(activeIndex);

  useEffect(() => {
    if (previousIndex.current === activeIndex) return;
    direction.setValue(activeIndex > previousIndex.current ? 1 : -1);
    previousIndex.current = activeIndex;
    slide.setValue(0);
    Animated.timing(slide, {
      duration: SLIDE_DURATION,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true
    }).start();
  }, [activeIndex, direction, slide]);

  const slots: Record<ProfileTab, ReactNode> = {
    calendar: calendarContent,
    metrics: metricsContent,
    recordas: recordasContent,
    trends: trendsContent
  };
  const slot = slots[activeTab];

  return (
    <>
      <View accessibilityRole="tablist" style={styles.container}>
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;

          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              key={tab.key}
              onPress={() => onChange(tab.key)}
              style={styles.tab}
              testID={`profile-tab-${tab.key}`}
            >
              <AppText
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                numberOfLines={1}
                style={[styles.label, isActive && styles.labelActive]}
                variant="buttonLarge"
              >
                {t(tab.labelKey)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {activeTab === "recordas" && recordasContent === undefined ? null : (
        <Animated.View
          style={[styles.content, { opacity: slide, transform: [{ translateX: offset }] }]}
        >
          {slot ?? (
            <AppText style={styles.empty} testID={`profile-coming-soon-${activeTab}`}>
              {t("profile.comingSoon")}
            </AppText>
          )}
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: spacing[3]
  },
  content: {
    marginTop: spacing[4]
  },
  empty: {
    color: colors.neutrals[300],
    paddingVertical: spacing[8],
    textAlign: "center"
  },
  label: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    textAlign: "center"
  },
  labelActive: {
    color: colors.primary[500]
  },
  // No indicator bar under the labels (profile v1, 12/03/2026): the active tab is the green one.
  // Each tab is as wide as its label, sharing what is left, so "Calendário" fits on one line.
  tab: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "center",
    minHeight: 44
  }
});
