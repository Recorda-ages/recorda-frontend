import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useQuery } from "@tanstack/react-query";
import { type ComponentRef, useEffect, useId, useRef, useState } from "react";
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View
} from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, LikeButton } from "@/components/ui";
import { useIsScreenVisible } from "@/hooks/ScreenVisibilityContext";
import {
  MEDIA_ACTIONS_HEIGHT,
  MEDIA_CAPTION_HEIGHT,
  MEDIA_TOP_GAP,
  useMediaFrame
} from "@/hooks/useAppLayout";
import { useAppForeground } from "@/hooks/useAppForeground";
import { resolveApiAssetUrl, useAuthImageSource, type AuthImageSource } from "@/services/api";
import { colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

import { RecordaSoundControl } from "./RecordaSoundControl";
import { VideoLoadingSpinner } from "./VideoLoadingSpinner";
import { recordaCommentsQueryKey } from "../queryKeys";
import { feedService } from "../services/feedService";
import { useFeedAudioActions, useFeedFocusKey } from "../state/FeedAudioContext";
import type { FeedItem } from "../types";
import { formatFeedDate } from "../utils/formatFeedDate";

/** "unknown" while the signed-in user isn't available: the menu then stays closed. */
export type RecordaOwnership = "own" | "other" | "unknown";

type RecordaCardProps = Readonly<{
  /** Tells apart the same Recorda shown in both feed tabs. Defaults to the Recorda id. */
  focusKey?: string;
  item: FeedItem;
  /** Opens the author's profile from the avatar or username, without opening the Recorda. */
  onAuthorPress: () => void;
  /** Opens the comments sheet. */
  onComment: () => void;
  onDelete?: () => void;
  onReport: () => void;
  onToggleLike: (liked: boolean) => Promise<void>;
  onShare?: () => void;
  ownership: RecordaOwnership;
}>;

/** Where the three-dots button sits on screen, in window coordinates. */
type MenuAnchor = { bottom: number; right: number; top: number };

const MORE_ICON_SIZE = 18;
const MENU_ICON_SIZE = 20;
const COMMENTS_STALE_TIME_MS = 30_000;
const AUTHOR_COLOR = "#C2D4CB";
const ACTION_COLOR = "#C1D7CB";

export function RecordaCard({
  focusKey,
  item,
  onAuthorPress,
  onComment,
  onDelete,
  onReport,
  onToggleLike,
  onShare,
  ownership
}: RecordaCardProps) {
  const { t, i18n } = useTranslation();
  const frame = useMediaFrame();
  const moreButton = useRef<ComponentRef<typeof View>>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<MenuAnchor | null>(null);
  const [prevItem, setPrevItem] = useState(item);
  const [likesCount, setLikesCount] = useState(item.likes_count);
  const [isLiked, setIsLiked] = useState(item.is_liked);
  // The Feed is the Recorda's only screen: a long caption opens in place, over the song and
  // comment rows, and a second tap closes it.
  const [isCaptionOpen, setIsCaptionOpen] = useState(false);
  const isFocused = useFeedFocusKey() === (focusKey ?? item.recorda_id);
  // The feed doesn't carry comments: they are read for the post on screen only, into the
  // same cache the comments sheet uses, so opening it is instant.
  const comments = useQuery({
    enabled: isFocused,
    queryKey: recordaCommentsQueryKey(item.recorda_id),
    queryFn: ({ signal }) => feedService.getComments(item.recorda_id, signal),
    staleTime: COMMENTS_STALE_TIME_MS
  });

  if (item !== prevItem) {
    setPrevItem(item);
    setLikesCount(item.likes_count);
    setIsLiked(item.is_liked);
  }

  const formattedDate = formatFeedDate(item.created_at, i18n.language);
  const avatarUrl = item.author.profile_picture_url
    ? resolveApiAssetUrl(item.author.profile_picture_url)
    : null;
  const avatarSource = useAuthImageSource(avatarUrl);
  const mediaUrl = resolveApiAssetUrl(item.media_url);
  const coverSource = item.song_cover_url ? { uri: item.song_cover_url } : undefined;
  const commentCount = comments.data?.length;
  const firstComment = comments.data?.[0];

  const openMenu = () => {
    setIsMenuOpen(true);
    moreButton.current?.measureInWindow((x, y, width, height) =>
      setMenuAnchor({
        bottom: y + height,
        right: Dimensions.get("window").width - x - width,
        top: y
      })
    );
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
    setMenuAnchor(null);
  };

  const stop = (event?: { stopPropagation?: () => void }) => event?.stopPropagation?.();

  return (
    <>
      <View
        style={[styles.page, { height: frame.pageHeight }]}
        testID={`feed-post-${item.recorda_id}`}
      >
        <View style={[styles.mediaFrame, { borderRadius: frame.radius, height: frame.height }]}>
          <RecordaCardMedia
            accessibilityLabel={item.description ?? item.song_title}
            focusKey={focusKey ?? item.recorda_id}
            mediaType={item.media_type}
            mediaUrl={mediaUrl}
            recordaId={item.recorda_id}
          />
        </View>

        <View style={styles.caption}>
          <View style={styles.authorRow}>
            {/* The username is the accessible control; the avatar only widens the target. */}
            <Pressable
              accessible={false}
              onPress={(event) => {
                stop(event);
                onAuthorPress();
              }}
              testID="recorda-author-avatar-button"
            >
              {avatarSource ? (
                <Image source={avatarSource} style={styles.avatar} testID="recorda-author-avatar" />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Icon color={colors.neutrals[400]} size={14} source="account" />
                </View>
              )}
            </Pressable>
            <Pressable
              accessibilityLabel={t("profile.openA11y", { username: item.author.username })}
              accessibilityRole="button"
              hitSlop={6}
              onPress={(event) => {
                stop(event);
                onAuthorPress();
              }}
            >
              <AppText numberOfLines={1} style={styles.username}>
                @{item.author.username}
              </AppText>
            </Pressable>
            <AppText numberOfLines={1} style={styles.date}>
              · {formattedDate}
            </AppText>
            <Pressable
              accessibilityLabel={t("feed.more")}
              accessibilityRole="button"
              disabled={ownership === "unknown"}
              hitSlop={10}
              onPress={(event) => {
                stop(event);
                openMenu();
              }}
              ref={moreButton}
              style={styles.more}
            >
              <Icon color={AUTHOR_COLOR} size={MORE_ICON_SIZE} source="dots-horizontal" />
            </Pressable>
          </View>

          {isCaptionOpen ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.captionOpen}
              testID="recorda-caption-open"
            >
              <AppText
                accessibilityHint={t("feed.caption.collapse")}
                onPress={() => setIsCaptionOpen(false)}
                style={styles.description}
              >
                {item.description}
              </AppText>
            </ScrollView>
          ) : (
            // Two lines at most, and the space is kept without a caption, so every page
            // lines up. A tap shows the whole text.
            <AppText
              accessibilityHint={item.description ? t("feed.caption.expand") : undefined}
              ellipsizeMode="tail"
              numberOfLines={2}
              onPress={item.description ? () => setIsCaptionOpen(true) : undefined}
              style={styles.description}
            >
              {item.description ?? ""}
            </AppText>
          )}

          {isCaptionOpen ? null : (
            <>
              <View style={styles.songRow}>
                <View style={styles.disc}>
                  {coverSource ? (
                    <Image contentFit="cover" source={coverSource} style={styles.discCover} />
                  ) : (
                    <Icon color={colors.neutrals[400]} size={14} source="music-note" />
                  )}
                </View>
                <View style={styles.songCopy}>
                  <AppText numberOfLines={1} style={styles.songTitle}>
                    {item.song_title}
                  </AppText>
                  <AppText numberOfLines={1} style={styles.songArtist}>
                    {item.song_artist_name}
                  </AppText>
                </View>
                <RecordaSoundControl
                  hasPreview={Boolean(item.song_preview_url)}
                  recordaId={item.recorda_id}
                  variant="inline"
                />
              </View>

              <Pressable
                accessibilityLabel={
                  commentCount
                    ? t("feed.commentPreview.open", { count: commentCount })
                    : t("feed.comment")
                }
                accessibilityRole="button"
                onPress={(event) => {
                  stop(event);
                  onComment();
                }}
                style={styles.commentPreview}
                testID={`feed-comment-preview-${item.recorda_id}`}
              >
                {comments.isSuccess ? (
                  firstComment ? (
                    <>
                      <AppText numberOfLines={1} style={styles.commentAuthor}>
                        @{firstComment.username}
                      </AppText>
                      <AppText numberOfLines={1} style={styles.commentText}>
                        {firstComment.content}
                      </AppText>
                    </>
                  ) : (
                    <AppText numberOfLines={1} style={styles.commentText}>
                      {t("feed.commentPreview.empty")}
                    </AppText>
                  )
                ) : (
                  <View style={styles.commentText} />
                )}
                <Icon color="#7B9D8B" size={14} source="chevron-right" />
              </Pressable>
            </>
          )}
        </View>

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
            testID={`like-button-${item.recorda_id}`}
            variant="feed"
          />
          <Pressable
            accessibilityLabel={t("feed.comment")}
            accessibilityRole="button"
            hitSlop={6}
            onPress={(event) => {
              stop(event);
              onComment();
            }}
            style={styles.action}
            testID={`feed-comment-button-${item.recorda_id}`}
          >
            <Icon color={ACTION_COLOR} size={20} source="chat-outline" />
            {commentCount ? <AppText style={styles.actionCount}>{commentCount}</AppText> : null}
          </Pressable>
          <Pressable
            accessibilityLabel={t("feed.share")}
            accessibilityRole="button"
            hitSlop={6}
            onPress={(event) => {
              stop(event);
              onShare?.();
            }}
            style={[styles.action, styles.share]}
          >
            <Icon color={ACTION_COLOR} size={20} source="export-variant" />
          </Pressable>
        </View>
      </View>
      {isMenuOpen && ownership !== "unknown" ? (
        <RecordaCardMenu
          anchor={menuAnchor}
          onClose={closeMenu}
          onDelete={
            onDelete
              ? () => {
                  closeMenu();
                  onDelete();
                }
              : undefined
          }
          onReport={() => {
            closeMenu();
            onReport();
          }}
          ownership={ownership}
        />
      ) : null}
    </>
  );
}

const MENU_GAP = spacing[1];

// A sibling of the card rather than a child: touches inside a Modal still bubble through
// its React ancestors, and the card's own press would open the details.
function RecordaCardMenu({
  anchor,
  onClose,
  onDelete,
  onReport,
  ownership
}: Readonly<{
  anchor: MenuAnchor | null;
  onClose: () => void;
  onDelete?: () => void;
  onReport: () => void;
  ownership: "own" | "other";
}>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [menuHeight, setMenuHeight] = useState(0);

  // Opens below the button, or above it when it would run past the bottom safe area.
  // Hidden until both the button and the menu itself have been measured.
  const isPlaced = anchor !== null && menuHeight > 0;
  const fitsBelow =
    anchor !== null && anchor.bottom + MENU_GAP + menuHeight <= windowHeight - insets.bottom;
  const position = anchor
    ? {
        right: anchor.right,
        top: fitsBelow
          ? anchor.bottom + MENU_GAP
          : Math.max(insets.top, anchor.top - MENU_GAP - menuHeight)
      }
    : null;

  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent transparent visible>
      <Pressable
        accessibilityLabel={t("publishedRecorda.cancel")}
        onPress={onClose}
        style={StyleSheet.absoluteFill}
        testID="recorda-card-menu-backdrop"
      />
      <View
        onLayout={(event) => setMenuHeight(event.nativeEvent.layout.height)}
        style={[styles.menu, position, !isPlaced && styles.menuHidden]}
        testID="recorda-card-menu"
      >
        {ownership === "own" ? (
          <Pressable
            accessibilityRole="button"
            disabled={!onDelete}
            onPress={onDelete}
            style={styles.menuItem}
            testID="recorda-card-menu-delete"
          >
            <Icon color={colors.error[200]} size={MENU_ICON_SIZE} source="trash-can-outline" />
            <AppText style={[styles.menuLabel, styles.menuDestructive]}>
              {t("publishedRecorda.delete")}
            </AppText>
          </Pressable>
        ) : (
          <>
            {/* Disabled until the backend has a "not interested" contract, so a tap
                never looks like it did something. */}
            <Pressable accessibilityRole="button" disabled style={styles.menuItem}>
              <Icon color={colors.neutrals[200]} size={MENU_ICON_SIZE} source="eye-off-outline" />
              <AppText style={styles.menuLabel}>{t("publishedRecorda.notInterested")}</AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onReport} style={styles.menuItem}>
              <Icon
                color={colors.error[200]}
                size={MENU_ICON_SIZE}
                source="message-alert-outline"
              />
              <AppText style={[styles.menuLabel, styles.menuDestructive]}>
                {t("publishedRecorda.report")}
              </AppText>
            </Pressable>
          </>
        )}
      </View>
    </Modal>
  );
}

type RecordaCardMediaProps = Readonly<{
  accessibilityLabel: string;
  focusKey: string;
  mediaType: FeedItem["media_type"];
  mediaUrl: string;
  recordaId: string;
}>;

function RecordaCardMedia({
  accessibilityLabel,
  focusKey,
  mediaType,
  mediaUrl,
  recordaId
}: RecordaCardMediaProps) {
  const source = useAuthImageSource(mediaUrl);

  if (mediaType === "VIDEO") {
    return (
      <RecordaCardVideo
        accessibilityLabel={accessibilityLabel}
        focusKey={focusKey}
        recordaId={recordaId}
        source={source}
      />
    );
  }

  return (
    <Image
      accessibilityLabel={accessibilityLabel}
      contentFit="cover"
      source={source}
      style={styles.media}
      testID="recorda-media-image"
      transition={150}
    />
  );
}

type RecordaCardVideoProps = Readonly<{
  accessibilityLabel: string;
  focusKey: string;
  recordaId: string;
  source: AuthImageSource | undefined;
}>;

function RecordaCardVideo({
  accessibilityLabel,
  focusKey,
  recordaId,
  source
}: RecordaCardVideoProps) {
  const isFocused = useFeedFocusKey() === focusKey;
  // Cards that were never focused render a plain placeholder: creating a native player and
  // video view for every card that scrolls past is what stuttered the list. Once focused,
  // the player stays mounted so coming back doesn't reload it.
  const [hasBeenFocused, setHasBeenFocused] = useState(isFocused);
  const [isReady, setIsReady] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const { setMediaReady } = useFeedAudioActions();
  const reporter = useId();

  if (isFocused && !hasBeenFocused) {
    setHasBeenFocused(true);
  }

  // The song waits for this video; a failed load releases it too so it isn't muted forever.
  const canPlaySong = isReady || hasFailed || (hasBeenFocused && !source);

  useEffect(() => {
    setMediaReady(recordaId, canPlaySong, reporter);
  }, [canPlaySong, recordaId, reporter, setMediaReady]);

  useEffect(
    () => () => setMediaReady(recordaId, false, reporter),
    [recordaId, reporter, setMediaReady]
  );

  return (
    <View style={styles.media}>
      {hasBeenFocused && source ? (
        <FocusedVideo
          accessibilityLabel={accessibilityLabel}
          isFocused={isFocused}
          isReady={isReady}
          onFailed={() => setHasFailed(true)}
          onReadyChange={setIsReady}
          source={source}
        />
      ) : null}
      {isReady ? null : (
        <View pointerEvents="none" style={styles.videoPlaceholder}>
          {hasBeenFocused ? (
            <VideoLoadingSpinner />
          ) : (
            <Icon
              color={withOpacity(colors.neutrals[100], 0.5)}
              size={44}
              source="play-circle-outline"
            />
          )}
        </View>
      )}
    </View>
  );
}

type FocusedVideoProps = Readonly<{
  accessibilityLabel: string;
  isFocused: boolean;
  isReady: boolean;
  onFailed: () => void;
  onReadyChange: (ready: boolean) => void;
  source: AuthImageSource;
}>;

function FocusedVideo({
  accessibilityLabel,
  isFocused,
  isReady,
  onFailed,
  onReadyChange,
  source
}: FocusedVideoProps) {
  const player = useVideoPlayer(source, (playerInstance) => {
    playerInstance.muted = true;
    playerInstance.loop = true;
  });
  // The focused card only plays while its screen is on top and the app is in front.
  const isScreenVisible = useIsScreenVisible();
  const isForeground = useAppForeground();
  const shouldPlay = isFocused && isScreenVisible && isForeground;

  // Latest props without resubscribing to the player on every render.
  const latest = useRef({ onFailed, onReadyChange, shouldPlay });
  useEffect(() => {
    latest.current = { onFailed, onReadyChange, shouldPlay };
  });

  useEffect(() => {
    const handleStatus = (status: string) => {
      latest.current.onReadyChange(status === "readyToPlay");
      if (status === "error") latest.current.onFailed();
      // A play() issued while the video was still loading can be dropped natively.
      if (status === "readyToPlay" && latest.current.shouldPlay) player.play();
    };
    const subscription = player.addListener("statusChange", ({ status }) => handleStatus(status));
    // A video that got ready before this subscription would never report it (and keep
    // its song waiting), so the current status counts too.
    handleStatus(player.status);
    return () => subscription.remove();
  }, [player]);

  useEffect(() => {
    if (shouldPlay) player.play();
    else player.pause();
  }, [player, shouldPlay]);

  return (
    <VideoView
      accessibilityLabel={accessibilityLabel}
      contentFit="cover"
      nativeControls={false}
      player={player}
      style={[StyleSheet.absoluteFill, !isReady && styles.hiddenVideo]}
    />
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
    fontSize: 11
  },
  actions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    height: MEDIA_ACTIONS_HEIGHT
  },
  authorRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 7,
    marginBottom: 7
  },
  avatar: {
    borderRadius: 11.5,
    height: 23,
    width: 23
  },
  avatarFallback: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    justifyContent: "center"
  },
  caption: {
    height: MEDIA_CAPTION_HEIGHT,
    paddingHorizontal: 5,
    paddingTop: 10
  },
  captionOpen: {
    flex: 1
  },
  commentAuthor: {
    color: "#BED1C6",
    flexShrink: 0,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 11,
    maxWidth: "34%"
  },
  commentPreview: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
    minHeight: 36
  },
  commentText: {
    color: "#9EB6A8",
    flex: 1,
    fontSize: 11
  },
  date: {
    color: "#91A99E",
    flexShrink: 1,
    fontSize: 11
  },
  description: {
    color: "#F2F8F5",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
    minHeight: 40
  },
  disc: {
    alignItems: "center",
    backgroundColor: "#121212",
    borderColor: withOpacity("#555555", 0.33),
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    width: 36
  },
  discCover: {
    borderRadius: 10,
    height: 20,
    width: 20
  },
  mediaFrame: {
    backgroundColor: "#172B24",
    borderColor: withOpacity("#CAFFF1", 0.14),
    borderWidth: 1,
    marginTop: MEDIA_TOP_GAP,
    overflow: "hidden",
    width: "100%"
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
  share: {
    marginLeft: "auto"
  },
  songArtist: {
    color: "#8EA99B",
    fontSize: 11,
    marginTop: 2
  },
  songCopy: {
    flex: 1,
    minWidth: 0
  },
  songRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 9,
    minHeight: 44
  },
  songTitle: {
    color: "#B4CDC0",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  username: {
    color: AUTHOR_COLOR,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 11
  },
  // Same look as the details screen's three-dots menu.
  menu: {
    backgroundColor: colors.neutrals[800],
    borderRadius: radius.lg,
    paddingVertical: spacing[1],
    position: "absolute"
  },
  menuDestructive: {
    color: colors.error[200]
  },
  menuHidden: {
    opacity: 0
  },
  menuItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing[2],
    minHeight: 48,
    paddingHorizontal: spacing[4]
  },
  menuLabel: {
    color: colors.neutrals[200],
    fontFamily: fontFamily.display.medium
  },
  hiddenVideo: {
    opacity: 0
  },
  media: {
    height: "100%",
    width: "100%"
  },
  videoPlaceholder: {
    alignItems: "center",
    backgroundColor: "#172B24",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  }
});
