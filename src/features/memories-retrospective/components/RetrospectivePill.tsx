import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { colors, fontFamily, spacing, withOpacity } from "@/theme";

const DISC_SIZE = 34;
const DISC_TURN_MS = 6000;

type RetrospectivePillProps = Readonly<{
  onPress: () => void;
  /** The most recent year with a retrospective. */
  year: number;
}>;

/**
 * Acesso à Retrospectiva no corpo do Perfil: uma pílula de vidro com um disco girando,
 * "Seu 2026 em Recordas" e "Ouvir". Só aparece quando há uma disponível.
 */
export function RetrospectivePill({ onPress, year }: RetrospectivePillProps) {
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityHint={t("retrospective.pillHint", { year })}
      accessibilityLabel={t("retrospective.open")}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      testID="retrospective-pill"
    >
      <SpinningDisc />
      <AppText numberOfLines={1} style={styles.text}>
        <AppText style={styles.year}>{t("retrospective.pillYear", { year })}</AppText>
        {` ${t("retrospective.pillRest")}`}
      </AppText>
      <View style={styles.listen}>
        <AppText style={styles.listenText}>{t("retrospective.listen")}</AppText>
      </View>
    </Pressable>
  );
}

/** Um disco pequeno girando devagar; parado com Reduce Motion. */
function SpinningDisc() {
  const reduceMotion = useReduceMotion();
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.timing(turn, {
        duration: DISC_TURN_MS,
        easing: Easing.linear,
        toValue: 1,
        useNativeDriver: true
      })
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, turn]);

  return (
    <Animated.View
      style={[
        styles.disc,
        {
          transform: [
            { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }
          ]
        }
      ]}
    >
      <View style={[styles.groove, styles.grooveOuter]} />
      <View style={[styles.groove, styles.grooveInner]} />
      <View style={styles.label}>
        <View style={styles.labelMark} />
        <View style={styles.hole} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  disc: {
    alignItems: "center",
    backgroundColor: "#111113",
    borderRadius: DISC_SIZE / 2,
    height: DISC_SIZE,
    justifyContent: "center",
    width: DISC_SIZE
  },
  groove: {
    borderColor: withOpacity("#FFFFFF", 0.08),
    borderWidth: StyleSheet.hairlineWidth,
    position: "absolute"
  },
  grooveInner: {
    borderRadius: 11,
    height: 22,
    width: 22
  },
  grooveOuter: {
    borderRadius: 14.5,
    height: 29,
    width: 29
  },
  hole: {
    backgroundColor: "#111113",
    borderRadius: 1.5,
    height: 3,
    width: 3
  },
  label: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: 6.5,
    height: 13,
    justifyContent: "center",
    width: 13
  },
  // A mark on the label, so the turn can be seen.
  labelMark: {
    backgroundColor: withOpacity("#06231B", 0.55),
    borderRadius: 1,
    height: 2,
    left: 3,
    position: "absolute",
    top: 3,
    width: 2
  },
  listen: {
    backgroundColor: colors.primary[500],
    borderRadius: 999,
    paddingHorizontal: spacing[3],
    paddingVertical: 7
  },
  listenText: {
    color: "#06231B",
    fontFamily: fontFamily.primary.bold,
    fontSize: 11
  },
  pill: {
    alignItems: "center",
    backgroundColor: withOpacity("#FFFFFF", 0.06),
    borderColor: withOpacity("#FFFFFF", 0.12),
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    height: 46,
    paddingHorizontal: 6
  },
  pressed: {
    backgroundColor: withOpacity("#FFFFFF", 0.1)
  },
  text: {
    color: "#EAEAEA",
    flex: 1,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  year: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 13
  }
});
