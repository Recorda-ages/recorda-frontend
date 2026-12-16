import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";

import { AppText, LikeButton } from "@/components/ui";
import { FEED_ICON_SIZE } from "@/components/ui/LikeButton";
import { MEDIA_ACTIONS_HEIGHT, MEDIA_AUTHOR_HEIGHT } from "@/hooks/useAppLayout";
import { formatFeedDate } from "@/features/feed/utils/formatFeedDate";
import { resolveApiAssetUrl, useAuthImageSource } from "@/services/api";
import { colors, fontFamily } from "@/theme";

import type { TrendResponse } from "../types";
import { toTemplateItems } from "../utils/toTemplateItems";
import { TrendTemplate } from "./TrendTemplate";

const AUTHOR_COLOR = "#C2D4CB";
const ACTION_COLOR = "#C1D7CB";
const JOIN_HEIGHT = 40;

type TrendStoryPostProps = Readonly<{
  /** Height available for the whole post (one Feed page, or the screen it is shown on). */
  height: number;
  isOwn: boolean;
  onAuthorPress: () => void;
  onComment: () => void;
  onDelete?: () => void;
  onJoin: () => void;
  onOpenTrend: () => void;
  /** Shares the card as an image; offered on your own posts only, like a Recorda. */
  onShare?: () => void;
  onToggleLike: (liked: boolean) => Promise<void>;
  onZoom: () => void;
  response: TrendResponse;
  /** True while this post's card is being exported. */
  sharing?: boolean;
  width: number;
}>;

/**
 * A trend response in the Feed, laid out like a Recorda: the author row sits above, and the
 * template takes the place of the media. Tapping the template only zooms it; "Trend · name"
 * opens the trend page; "Clique para fazer o seu" (not on your own post) starts yours.
 */
export function TrendStoryPost({
  height,
  isOwn,
  onAuthorPress,
  onComment,
  onDelete,
  onJoin,
  onOpenTrend,
  onShare,
  onToggleLike,
  onZoom,
  response,
  sharing = false,
  width
}: TrendStoryPostProps) {
  const { t, i18n } = useTranslation();
  const [likesCount, setLikesCount] = useState(response.likes_count);
  const [isLiked, setIsLiked] = useState(response.is_liked);
  const avatarSource = useAuthImageSource(
    response.author.profile_picture_url
      ? resolveApiAssetUrl(response.author.profile_picture_url)
      : null
  );
  // The template is as tall as the page allows, in 9:16, and never wider than the column.
  const free = height - MEDIA_AUTHOR_HEIGHT - MEDIA_ACTIONS_HEIGHT - (isOwn ? 8 : JOIN_HEIGHT);
  const templateWidth = Math.max(Math.min(width, Math.floor((free * 9) / 16)), 120);

  return (
    <View style={[styles.page, { height }]} testID={`trend-post-${response.response_id}`}>
      <View style={styles.authorRow}>
        <Pressable accessible={false} onPress={onAuthorPress}>
          {avatarSource ? (
            <Image source={avatarSource} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Icon color={colors.neutrals[400]} size={18} source="account" />
            </View>
          )}
        </Pressable>
        <View style={styles.authorCopy}>
          <View style={styles.authorLine}>
            <Pressable
              accessibilityLabel={t("profile.openA11y", { username: response.author.username })}
              accessibilityRole="button"
              hitSlop={6}
              onPress={onAuthorPress}
            >
              <AppText numberOfLines={1} style={styles.username}>
                @{response.author.username}
              </AppText>
            </Pressable>
            <AppText numberOfLines={1} style={styles.date}>
              · {formatFeedDate(response.created_at, i18n.language)}
            </AppText>
          </View>
          <Pressable
            accessibilityLabel={t("trends.openTrendA11y", { title: response.trend.title })}
            accessibilityRole="button"
            hitSlop={6}
            onPress={onOpenTrend}
            style={styles.trendLink}
            testID="trend-post-open-trend"
          >
            <Icon color={colors.primary[400]} size={12} source="fire" />
            <AppText style={styles.trendLabel}>{t("trends.label")}</AppText>
            <AppText numberOfLines={1} style={styles.trendTitle}>
              · {response.trend.title}
            </AppText>
          </Pressable>
        </View>
        {isOwn && onDelete ? (
          <Pressable
            accessibilityLabel={t("trends.delete")}
            accessibilityRole="button"
            hitSlop={10}
            onPress={onDelete}
            style={styles.more}
            testID="trend-post-delete"
          >
            <Icon color={AUTHOR_COLOR} size={18} source="trash-can-outline" />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        accessibilityHint={t("trends.zoomHint")}
        accessibilityRole="imagebutton"
        onPress={onZoom}
        style={styles.media}
        testID="trend-post-template"
      >
        <View style={styles.templateShadow}>
          <TrendTemplate
            itemCount={response.trend.item_count}
            itemType={response.trend.item_type}
            items={toTemplateItems(response.items)}
            layout={response.layout}
            showNames={response.show_names !== false}
            theme={response.theme}
            title={response.trend.title}
            width={templateWidth}
          />
        </View>
      </Pressable>

      {isOwn ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={onJoin}
          style={styles.join}
          testID="trend-post-join"
        >
          <AppText style={styles.joinLabel}>{t("trends.join")}</AppText>
          <Icon color={colors.primary[400]} size={16} source="chevron-right" />
        </Pressable>
      )}

      <View style={styles.actions}>
        <LikeButton
          accessibilityLabel={t("feed.like")}
          count={likesCount}
          initialLiked={isLiked}
          onChange={({ count, liked }) => {
            setLikesCount(count);
            setIsLiked(liked);
          }}
          onToggle={onToggleLike}
          testID={`trend-like-${response.response_id}`}
          variant="feed"
        />
        <Pressable
          accessibilityLabel={t("feed.comment")}
          accessibilityRole="button"
          hitSlop={6}
          onPress={onComment}
          style={styles.action}
          testID={`trend-comment-${response.response_id}`}
        >
          <Icon color={ACTION_COLOR} size={FEED_ICON_SIZE} source="chat-outline" />
          {response.comments_count ? (
            <AppText style={styles.actionCount}>{response.comments_count}</AppText>
          ) : null}
        </Pressable>
        {isOwn && onShare ? (
          <Pressable
            accessibilityLabel={t("trendExport.share")}
            accessibilityRole="button"
            accessibilityState={{ busy: sharing, disabled: sharing }}
            disabled={sharing}
            hitSlop={6}
            onPress={onShare}
            style={styles.action}
            testID={`trend-share-${response.response_id}`}
          >
            {sharing ? (
              <ActivityIndicator color={ACTION_COLOR} size="small" />
            ) : (
              <Icon color={ACTION_COLOR} size={FEED_ICON_SIZE} source="export-variant" />
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44
  },
  actionCount: {
    color: ACTION_COLOR,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 16
  },
  actions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 18,
    height: MEDIA_ACTIONS_HEIGHT
  },
  authorCopy: {
    flex: 1,
    minWidth: 0
  },
  authorLine: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minWidth: 0
  },
  authorRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    height: MEDIA_AUTHOR_HEIGHT,
    paddingBottom: 8,
    paddingHorizontal: 4,
    paddingTop: 4
  },
  avatar: {
    borderRadius: 20,
    height: 40,
    width: 40
  },
  avatarFallback: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    justifyContent: "center"
  },
  date: {
    color: "#8EA99B",
    flexShrink: 1,
    fontSize: 11
  },
  join: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 2,
    height: JOIN_HEIGHT,
    paddingHorizontal: 5
  },
  joinLabel: {
    color: colors.primary[400],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14
  },
  media: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minHeight: 0
  },
  more: {
    alignItems: "center",
    height: 28,
    justifyContent: "center",
    marginLeft: "auto",
    width: 28
  },
  page: {
    paddingHorizontal: 16
  },
  templateShadow: {
    borderColor: "rgba(202,255,241,0.14)",
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden"
  },
  trendLabel: {
    color: "#B4CDC0",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 10
  },
  trendLink: {
    alignItems: "center",
    flexDirection: "row",
    gap: 3,
    marginTop: 2,
    minWidth: 0
  },
  trendTitle: {
    color: "#8EA99B",
    flexShrink: 1,
    fontSize: 10
  },
  username: {
    color: AUTHOR_COLOR,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  }
});
