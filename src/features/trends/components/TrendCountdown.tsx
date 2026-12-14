import { useEffect, useRef, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Splits the time left into the two largest units that matter: days and hours, hours and
 * minutes, or minutes alone. Minutes round up, so "1min" still shows in the last seconds. */
export function splitRemaining(ms: number) {
  const totalMinutes = Math.max(0, Math.ceil(ms / MINUTE));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes };
}

/** "2 dias e 5 horas": only the units that aren't zero, each with its own plural. */
function spokenTime(t: TFunction, days: number, hours: number, minutes: number) {
  const parts = [
    days ? t("trends.countdown.unit.day", { count: days }) : null,
    hours ? t("trends.countdown.unit.hour", { count: hours }) : null,
    !days && minutes ? t("trends.countdown.unit.minute", { count: minutes }) : null
  ].filter((part): part is string => Boolean(part));
  return parts.length > 1
    ? t("trends.countdown.unit.join", { first: parts[0], last: parts[1] })
    : (parts[0] ?? "");
}

type TrendCountdownProps = Readonly<{
  /** ISO 8601 instant the next trend comes out (`next_trend_at`). */
  target: string;
  /** Called once when the countdown reaches zero, to fetch the new trend. */
  onElapsed?: () => void;
  testID?: string;
}>;

/** Time left until the next trend of the week, refreshed every minute. */
export function TrendCountdown({ onElapsed, target, testID }: TrendCountdownProps) {
  const { t } = useTranslation();
  const targetMs = Date.parse(target);
  const [now, setNow] = useState(() => Date.now());
  const remaining = targetMs - now;
  const elapsed = remaining <= 0;
  const onElapsedRef = useRef(onElapsed);

  useEffect(() => {
    onElapsedRef.current = onElapsed;
  }, [onElapsed]);

  useEffect(() => {
    if (Number.isNaN(targetMs) || elapsed) return;
    // Ticks on the minute boundary of the time left, so the label never lags a minute behind.
    const delay = remaining % MINUTE || MINUTE;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(delay, remaining) + 50);
    return () => clearTimeout(timer);
  }, [elapsed, now, remaining, targetMs]);

  useEffect(() => {
    if (elapsed && !Number.isNaN(targetMs)) onElapsedRef.current?.();
  }, [elapsed, targetMs]);

  if (Number.isNaN(targetMs)) return null;

  const { days, hours, minutes } = splitRemaining(remaining);
  const time = elapsed
    ? null
    : remaining > DAY
      ? t("trends.countdown.daysHours", { days, hours })
      : remaining > HOUR
        ? t("trends.countdown.hoursMinutes", { hours, minutes })
        : t("trends.countdown.minutes", { minutes });
  const label = time ? t("trends.countdown.label", { time }) : t("trends.countdown.arriving");

  return (
    <View
      accessibilityLabel={
        time ? t("trends.countdown.a11y", { time: spokenTime(t, days, hours, minutes) }) : label
      }
      accessible
      style={styles.pill}
      testID={testID}
    >
      <Icon color={colors.primary[300]} size={14} source="timer-sand" />
      <AppText style={styles.text}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.12),
    borderColor: withOpacity(colors.primary[500], 0.3),
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing[1],
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: spacing[1]
  },
  text: {
    color: colors.primary[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12,
    fontVariant: ["tabular-nums"]
  }
});
