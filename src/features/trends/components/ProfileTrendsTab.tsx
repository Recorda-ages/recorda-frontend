import { type NavigationProp, useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, Button } from "@/components/ui";
import { colors, spacing } from "@/theme";

import { useUserTrendResponses } from "../hooks/useTrendQueries";
import { TrendResponseGrid } from "./TrendResponseGrid";

type ProfileTrendsTabProps = Readonly<{
  isOwn: boolean;
  userId: string | undefined;
}>;

/** The profile's "Trends" tab: every trend post of the user, newest first. */
export function ProfileTrendsTab({ isOwn, userId }: ProfileTrendsTabProps) {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const responses = useUserTrendResponses(userId, true);
  const items = responses.data?.pages.flatMap((page) => page.items) ?? [];

  if (responses.isPending) {
    return (
      <View style={styles.state} testID="profile-trends-loading">
        <ActivityIndicator color={colors.primary[500]} />
      </View>
    );
  }
  if (responses.isError && items.length === 0) {
    return (
      <View style={styles.state}>
        <AppText style={styles.message}>{t("trends.profile.loadError")}</AppText>
        <Button
          label={t("feed.retry")}
          onPress={() => void responses.refetch()}
          variant="secondary"
        />
      </View>
    );
  }
  if (items.length === 0) {
    return (
      <View style={styles.state} testID="profile-trends-empty">
        <AppText style={styles.title}>
          {isOwn ? t("trends.profile.emptyOwnTitle") : t("trends.profile.emptyTitle")}
        </AppText>
        {isOwn ? <AppText style={styles.message}>{t("trends.profile.emptyOwn")}</AppText> : null}
      </View>
    );
  }

  return (
    <View
      onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}
      testID="profile-trends-grid"
    >
      {width > 0 ? (
        <TrendResponseGrid
          onOpen={(response) =>
            navigation.navigate("TrendResponse", { responseId: response.response_id })
          }
          responses={items}
          showTrendTitle
          width={width}
        />
      ) : null}
      {responses.hasNextPage ? (
        <Button
          label={t("trends.profile.loadMore")}
          loading={responses.isFetchingNextPage}
          onPress={() => void responses.fetchNextPage()}
          variant="secondary"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  message: {
    color: colors.neutrals[300],
    textAlign: "center"
  },
  state: {
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[8]
  },
  title: {
    color: colors.neutrals[100],
    textAlign: "center"
  }
});
