import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { resolveApiAssetUrl, useAuthImageSource } from "@/services/api";
import { baseColors, colors, fontFamily, radius, spacing } from "@/theme";

import type { FollowRequestDecision, NotificationItem } from "../types";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

type NotificationRowProps = Readonly<{
  item: NotificationItem;
  onPress?: () => void;
  /** Opens the sender's profile from their photo or name; the rest of the row keeps `onPress`. */
  onSenderPress?: () => void;
  onRespond: (decision: FollowRequestDecision) => void;
  responding: boolean;
}>;

type NotificationIndicatorProps = Readonly<{
  avatarUrl: string | null;
  isContentRemoved: boolean;
  notificationId: string;
  username: string | undefined;
}>;

function NotificationIndicator({
  avatarUrl,
  isContentRemoved,
  notificationId,
  username
}: NotificationIndicatorProps) {
  if (isContentRemoved) {
    return (
      <View
        style={[styles.avatar, styles.avatarFallback]}
        testID={`notification-system-icon-${notificationId}`}
      >
        <Icon color={colors.neutrals[100]} size={24} source="shield-alert-outline" />
      </View>
    );
  }

  if (avatarUrl) {
    return <Image contentFit="cover" source={avatarUrl} style={styles.avatar} transition={150} />;
  }

  return (
    <View style={[styles.avatar, styles.avatarFallback]}>
      <AppText style={styles.avatarInitial}>{username?.charAt(0).toUpperCase()}</AppText>
    </View>
  );
}

function RecordaThumbnail({ item }: Readonly<{ item: NotificationItem }>) {
  if (item.trend_image_url) {
    return (
      <View style={styles.thumbnail} testID={`notification-thumbnail-${item.notification_id}`}>
        <Image
          contentFit="cover"
          source={{ uri: item.trend_image_url }}
          style={StyleSheet.absoluteFill}
          transition={150}
        />
      </View>
    );
  }
  return <RecordaMediaThumbnail item={item} />;
}

function RecordaMediaThumbnail({ item }: Readonly<{ item: NotificationItem }>) {
  const isVideo = item.recorda_media_type === "VIDEO";
  const photoSource = useAuthImageSource(
    !isVideo && item.recorda_media_url ? resolveApiAssetUrl(item.recorda_media_url) : null
  );
  const source = isVideo
    ? item.recorda_song_cover_url
      ? { uri: item.recorda_song_cover_url }
      : null
    : photoSource;

  if (!item.recorda_media_url && !item.recorda_song_cover_url) return null;

  return (
    <View style={styles.thumbnail} testID={`notification-thumbnail-${item.notification_id}`}>
      {source ? (
        <Image
          contentFit="cover"
          source={source}
          style={StyleSheet.absoluteFill}
          transition={150}
        />
      ) : null}
      {isVideo ? (
        <View pointerEvents="none" style={styles.thumbnailBadge}>
          <Icon color={colors.neutrals[100]} size={18} source="play-circle-outline" />
        </View>
      ) : null}
    </View>
  );
}

function nonBlankOrFallback(value: string | null | undefined, fallback: string) {
  return value?.trim() || fallback;
}

export function NotificationRow({
  item,
  onPress,
  onRespond,
  onSenderPress,
  responding
}: NotificationRowProps) {
  const { t } = useTranslation();
  const elapsed = elapsedSince(item.created_at);
  const isContentRemoved = item.type === "CONTENT_REMOVED";
  const username = item.sender?.username;
  const avatarUrl = item.sender?.profile_picture_url
    ? resolveApiAssetUrl(item.sender.profile_picture_url)
    : null;
  const removedSong = nonBlankOrFallback(
    item.recorda_song_title,
    t("notifications.removedSongFallback")
  );
  const removalReason = nonBlankOrFallback(
    item.removal_reason,
    t("notifications.removalReasonFallback")
  );

  const indicator = (
    <NotificationIndicator
      avatarUrl={avatarUrl}
      isContentRemoved={isContentRemoved}
      notificationId={item.notification_id}
      username={username}
    />
  );
  const senderPress = isContentRemoved ? undefined : onSenderPress;

  const content = (
    <>
      {senderPress ? (
        <Pressable
          accessibilityLabel={t("notifications.openProfile", { username })}
          accessibilityRole="button"
          hitSlop={4}
          onPress={senderPress}
          style={({ pressed }) => pressed && styles.pressed}
          testID={`notification-sender-${item.notification_id}`}
        >
          {indicator}
        </Pressable>
      ) : (
        indicator
      )}

      <View style={styles.body}>
        <AppText numberOfLines={isContentRemoved ? undefined : 2} style={styles.message}>
          {isContentRemoved ? (
            t("notifications.types.CONTENT_REMOVED", {
              reason: removalReason,
              song: removedSong
            })
          ) : (
            <>
              {username ? (
                <AppText
                  accessibilityRole={senderPress ? "link" : undefined}
                  onPress={senderPress}
                  style={styles.username}
                  suppressHighlighting
                  testID={`notification-username-${item.notification_id}`}
                >
                  {username}{" "}
                </AppText>
              ) : null}
              {t(`notifications.types.${item.type}`, {
                trend: item.trend_title?.trim() || t("trends.label")
              })}
            </>
          )}
        </AppText>

        {item.type === "FOLLOW_REQUEST" && item.follow_id ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: responding }}
              disabled={responding}
              onPress={() => onRespond("accept")}
              style={[styles.action, styles.accept, responding && styles.disabled]}
              testID={`notification-accept-${item.notification_id}`}
            >
              <AppText style={styles.acceptLabel}>{t("notifications.accept")}</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: responding }}
              disabled={responding}
              onPress={() => onRespond("decline")}
              style={[styles.action, styles.decline, responding && styles.disabled]}
              testID={`notification-decline-${item.notification_id}`}
            >
              <AppText style={styles.declineLabel}>{t("notifications.decline")}</AppText>
            </Pressable>
          </View>
        ) : null}
      </View>

      <AppText style={styles.time}>{t(`notifications.time.${elapsed.unit}`, elapsed)}</AppText>
      {isContentRemoved ? null : <RecordaThumbnail item={item} />}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} testID={`notification-${item.notification_id}`}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID={`notification-${item.notification_id}`}
    >
      {content}
    </Pressable>
  );
}

function elapsedSince(createdAt: string) {
  const elapsed = Math.max(0, Date.now() - Date.parse(createdAt));

  if (elapsed < MINUTE_MS) {
    return { count: 0, unit: "now" };
  }

  if (elapsed < HOUR_MS) {
    return { count: Math.floor(elapsed / MINUTE_MS), unit: "minutes" };
  }

  if (elapsed < DAY_MS) {
    return { count: Math.floor(elapsed / HOUR_MS), unit: "hours" };
  }

  return { count: Math.floor(elapsed / DAY_MS), unit: "days" };
}

const styles = StyleSheet.create({
  accept: {
    backgroundColor: colors.primary[500]
  },
  acceptLabel: {
    color: baseColors.black,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  action: {
    borderRadius: radius.md,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1]
  },
  actions: {
    flexDirection: "row",
    gap: spacing[2],
    marginTop: spacing[2]
  },
  avatar: {
    borderRadius: 20,
    height: 40,
    width: 40
  },
  avatarFallback: {
    alignItems: "center",
    backgroundColor: colors.neutrals[700],
    justifyContent: "center"
  },
  avatarInitial: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.bold
  },
  body: {
    flex: 1
  },
  decline: {
    backgroundColor: colors.neutrals[700]
  },
  declineLabel: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  disabled: {
    opacity: 0.5
  },
  message: {
    color: colors.neutrals[100],
    fontSize: 13
  },
  pressed: {
    opacity: 0.7
  },
  row: {
    alignItems: "center",
    borderBottomColor: colors.neutrals[700],
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing[3],
    marginHorizontal: spacing[4],
    paddingVertical: spacing[3]
  },
  thumbnail: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    borderRadius: radius.sm,
    height: 44,
    justifyContent: "center",
    overflow: "hidden",
    width: 44
  },
  thumbnailBadge: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  time: {
    color: colors.neutrals[300],
    fontSize: 12
  },
  username: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.bold,
    fontSize: 13
  }
});
