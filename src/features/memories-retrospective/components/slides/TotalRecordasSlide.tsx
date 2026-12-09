import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { baseColors, colors, fontFamily } from "@/theme";

import { SlideFrame } from "./SlideFrame";

const COUNT_MS = 1200;

/** Slide 1: total de Recordas do período, contado até o número. */
export function TotalRecordasSlide({ total }: Readonly<{ total: number }>) {
  const { t } = useTranslation();
  const shown = useCountUp(total);

  return (
    <SlideFrame
      eyebrow={t("retrospective.total.eyebrow")}
      feature={
        <View
          accessibilityLabel={t("retrospective.total.title", { count: total })}
          accessibilityRole="text"
          accessible
          style={styles.feature}
          testID="retrospective-total"
        >
          <AppText style={styles.number}>{shown}</AppText>
          <AppText style={styles.unit}>{t("retrospective.total.unit", { count: total })}</AppText>
        </View>
      }
      subtitle={t("retrospective.total.subtitle")}
    />
  );
}

/** Counts from 0 to `total`, slowing near the end; Reduce Motion shows it at once. */
function useCountUp(total: number) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const value = new Animated.Value(0);
    const listener = value.addListener(({ value: current }) => setShown(Math.round(current)));
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        if (reduced) {
          setShown(total);
          return;
        }
        Animated.timing(value, {
          delay: 200,
          duration: COUNT_MS,
          easing: Easing.out(Easing.poly(4)),
          toValue: total,
          // The number is text: it has to come through JS.
          useNativeDriver: false
        }).start(({ finished }) => {
          if (finished && !cancelled) setShown(total);
        });
      });
    return () => {
      cancelled = true;
      value.stopAnimation();
      value.removeListener(listener);
    };
  }, [total]);
  return shown;
}

const styles = StyleSheet.create({
  feature: {
    marginBottom: 4,
    marginTop: 12
  },
  number: {
    color: baseColors.white,
    fontFamily: fontFamily.display.bold,
    fontSize: 112,
    fontVariant: ["tabular-nums"],
    includeFontPadding: false,
    letterSpacing: -5,
    lineHeight: 108
  },
  unit: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.extraBold,
    fontSize: 22
  }
});
