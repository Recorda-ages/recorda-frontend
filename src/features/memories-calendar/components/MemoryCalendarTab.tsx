import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { Button, ErrorState } from "@/components/ui";
import { spacing } from "@/theme";

import { useMemoryCalendar } from "../hooks/useMemoryCalendar";
import { MemoryCalendarGrid } from "./MemoryCalendarGrid";

function currentMonth() {
  const today = new Date();
  return { month: today.getMonth() + 1, year: today.getFullYear() };
}

/**
 * The Calendar tab of a profile: the month grid and a skeleton of its days while it loads.
 * Tapping a day with Recordas opens its first Recorda on the usual Recorda screen. The header stays on screen in
 * every state, so another month is always one arrow away.
 */
export function MemoryCalendarTab({ userId }: Readonly<{ userId?: string }>) {
  const { t } = useTranslation();
  const [today] = useState(currentMonth);
  const [visibleMonth, setVisibleMonth] = useState(today);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { month, year } = visibleMonth;
  const calendar = useMemoryCalendar(year, month, userId);

  return (
    <View style={styles.container}>
      <MemoryCalendarGrid
        calendar={calendar.data}
        loading={calendar.isLoading}
        month={month}
        onChangeMonth={(nextYear, nextMonth) =>
          setVisibleMonth({ month: nextMonth, year: nextYear })
        }
        onSelectDay={(day) => {
          if (day.count > 0 && day.first_recorda_id) {
            navigation.navigate("PublishedRecorda", { postId: day.first_recorda_id });
          }
        }}
        year={year}
      />
      {calendar.isError ? (
        <View style={styles.container}>
          <ErrorState message={t("memoriesCalendar.tab.loadError")} />
          <Button
            disabled={calendar.isRefetching}
            label={t("memoriesCalendar.tab.retry")}
            onPress={() => void calendar.refetch()}
            variant="secondary"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing[3] }
});
