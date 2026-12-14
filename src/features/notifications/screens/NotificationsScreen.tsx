import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, Button, ErrorState, Loading, ScreenHeader } from "@/components/ui";
import { colors, spacing } from "@/theme";

import { NotificationRow } from "../components/NotificationRow";
import {
  NOTIFICATIONS_QUERY_KEY,
  useMarkAllNotificationsAsRead,
  useNotifications,
  useRespondFollowRequest
} from "../hooks/useNotifications";
import type { NotificationItem } from "../types";

export function NotificationsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const notifications = useNotifications();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const markAllAsReadMutation = markAllAsRead.mutate;
  const respond = useRespondFollowRequest();
  const markedRef = useRef(false);
  const unreadCount = notifications.data?.pages[0]?.unread_count ?? 0;

  useEffect(() => {
    if (
      markedRef.current ||
      !notifications.isSuccess ||
      !notifications.isFetchedAfterMount ||
      notifications.isFetching ||
      unreadCount === 0
    ) {
      return;
    }

    markedRef.current = true;
    markAllAsReadMutation();
  }, [
    markAllAsReadMutation,
    notifications.isFetchedAfterMount,
    notifications.isFetching,
    notifications.isSuccess,
    unreadCount
  ]);

  useEffect(
    () => () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
    [queryClient]
  );

  const pressHandlerFor = (item: NotificationItem) => {
    if (item.type === "CONTENT_REMOVED") {
      if (item.is_read || markAllAsRead.isPending || respond.isPending) {
        return undefined;
      }

      return () => markAllAsRead.mutate();
    }

    if (item.recorda_id && ["COMMENT", "LIKE", "MENTION"].includes(item.type)) {
      const recordaId = item.recorda_id;

      return () => navigation.navigate("PublishedRecorda", { postId: recordaId }, { pop: true });
    }

    if (item.trend_response_id && item.type.startsWith("TREND_")) {
      const responseId = item.trend_response_id;

      return () => navigation.navigate("TrendResponse", { responseId });
    }

    if (item.type === "NEW_FOLLOWER" || item.type === "FOLLOW_ACCEPTED") {
      const userId = item.sender?.user_id;

      return userId
        ? () => navigation.navigate("UserProfile", { userId }, { pop: true })
        : undefined;
    }

    return undefined;
  };

  const senderPressHandlerFor = (item: NotificationItem) => {
    const userId = item.sender?.user_id;
    return userId ? () => navigation.navigate("UserProfile", { userId }, { pop: true }) : undefined;
  };

  const items = notifications.data?.pages.flatMap((page) => page.items) ?? [];

  const handleEndReached = () => {
    if (
      notifications.hasNextPage &&
      !notifications.isFetching &&
      !notifications.isFetchingNextPage &&
      !notifications.isFetchNextPageError &&
      !respond.isPending
    ) {
      void notifications.fetchNextPage();
    }
  };

  const renderFooter = () => {
    if (notifications.isFetchingNextPage) {
      return <Loading label={t("notifications.loading")} />;
    }

    if (notifications.isFetchNextPageError) {
      return (
        <View style={styles.feedback}>
          <ErrorState message={t("notifications.loadError")} />
          <Button
            disabled={respond.isPending}
            label={t("notifications.retry")}
            onPress={() => void notifications.fetchNextPage()}
            variant="secondary"
          />
        </View>
      );
    }

    return null;
  };

  return (
    <View style={styles.screen} testID="notifications-screen">
      <StatusBar style="light" />
      <SafeAreaView edges={["top"]} style={styles.content}>
        <ScreenHeader
          backLabel={t("notifications.back")}
          backTestID="notifications-back"
          onBack={() => navigation.goBack()}
          title={t("notifications.title")}
        />

        {notifications.isPending ? <Loading label={t("notifications.loading")} /> : null}

        {notifications.isError ? (
          <View style={styles.feedback}>
            <ErrorState message={t("notifications.loadError")} />
            <Button
              label={t("notifications.retry")}
              onPress={() => void notifications.refetch()}
              variant="secondary"
            />
          </View>
        ) : null}

        {markAllAsRead.isError ? (
          <View style={styles.readError}>
            <Button
              disabled={respond.isPending}
              label={t("notifications.retry")}
              onPress={() => markAllAsRead.mutate()}
              variant="secondary"
            />
          </View>
        ) : null}

        {respond.isError ? (
          <View style={styles.readError}>
            <ErrorState message={t("notifications.actionError")} />
          </View>
        ) : null}

        {notifications.isSuccess ? (
          <FlatList
            data={items}
            keyExtractor={(item) => item.notification_id}
            ListFooterComponent={renderFooter() ?? undefined}
            ListEmptyComponent={
              <AppText style={styles.empty} testID="notifications-empty">
                {t("notifications.empty")}
              </AppText>
            }
            renderItem={({ item }) => (
              <NotificationRow
                item={item}
                onPress={pressHandlerFor(item)}
                onSenderPress={senderPressHandlerFor(item)}
                onRespond={(decision) => respond.mutate({ decision, notification: item })}
                responding={respond.isPending || markAllAsRead.isPending}
              />
            )}
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.4}
            showsVerticalScrollIndicator={false}
            testID="notifications-list"
          />
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1
  },
  empty: {
    color: colors.neutrals[300],
    padding: spacing[6],
    textAlign: "center"
  },
  feedback: {
    gap: spacing[3],
    padding: spacing[4]
  },
  readError: {
    paddingHorizontal: spacing[4]
  },
  screen: {
    backgroundColor: colors.neutrals[900],
    flex: 1
  }
});
