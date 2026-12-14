import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { type ComponentRef, type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View
} from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedHeart, AppText, LikeButton, MarqueeText } from "@/components/ui";
import { FEED_ICON_SIZE } from "@/components/ui/LikeButton";
import { useIsScreenVisible } from "@/hooks/ScreenVisibilityContext";
import {
  MEDIA_ACTIONS_HEIGHT,
  MEDIA_AUTHOR_HEIGHT,
  MEDIA_CAPTION_HEIGHT,
  useMediaFrame
} from "@/hooks/useAppLayout";
import { useAppForeground } from "@/hooks/useAppForeground";
import { resolveApiAssetUrl, useAuthImageSource, type AuthImageSource } from "@/services/api";
import { ThemeChip } from "@/features/daily-theme";
import { colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

import { FittedCaption, Prefix } from "./FittedCaption";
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
  /** Only the profile's own Recordas feed offers it; without it the menu has no such item. */
  onSaveToGallery?: () => void;
  onToggleLike: (liked: boolean) => Promise<void>;
  /** Only the author's own Recorda can be shared; without it the card has no share button. */
  onShare?: () => void;
  ownership: RecordaOwnership;
}>;

/** Where the three-dots button sits on screen, in window coordinates. */
type MenuAnchor = { bottom: number; right: number; top: number };

const MORE_ICON_SIZE = 18;
const MENU_ICON_SIZE = 20;
const ACTION_ICON_SIZE = FEED_ICON_SIZE;
const COMMENTS_STALE_TIME_MS = 30_000;
const AUTHOR_COLOR = "#C2D4CB";
const ACTION_COLOR = "#C1D7CB";

/** Comments of one Recorda: read by the card on screen and prefetched for the next ones. */
export const recordaCommentsQuery = (recordaId: string) =>
  queryOptions({
    queryKey: recordaCommentsQueryKey(recordaId),
    queryFn: ({ signal }) => feedService.getComments(recordaId, signal),
    staleTime: COMMENTS_STALE_TIME_MS
  });

const COMMENTS_FADE_MS = 180;
/** Two taps on the media closer than this are a double tap. */
const DOUBLE_TAP_MS = 250;
const BURST_HEART_SIZE = 96;

export function RecordaCard({
  focusKey,
  item,
  onAuthorPress,
  onComment,
  onDelete,
  onReport,
  onSaveToGallery,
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
  // The Feed is the Recorda's only screen: a long caption opens in place over the comment
  // row, while author and song context remain visible above the media.
  const [isCaptionOpen, setIsCaptionOpen] = useState(false);
  const isFocused = useFeedFocusKey() === (focusKey ?? item.recorda_id);
  // The feed doesn't carry comments: they are read for the post on screen only, into the
  // same cache the comments sheet uses, so opening it is instant.
  const comments = useQuery({ ...recordaCommentsQuery(item.recorda_id), enabled: isFocused });
  // The feed prefetches the next posts' comments, so this is usually already loaded. When
  // it isn't, the count and the preview fade in instead of popping into place.
  const [commentsOpacity] = useState(() => new Animated.Value(comments.isSuccess ? 1 : 0));
  useEffect(() => {
    if (!comments.isSuccess) return;
    Animated.timing(commentsOpacity, {
      duration: COMMENTS_FADE_MS,
      toValue: 1,
      useNativeDriver: true
    }).start();
  }, [comments.isSuccess, commentsOpacity]);

  // Double tap on the media likes it, as on Instagram; on a post already liked it only
  // shows the heart again, never unlikes. The like button stays the accessible way in.
  const lastMediaTap = useRef(0);
  const [likeBurst, setLikeBurst] = useState(0);
  const handleMediaPress = () => {
    const now = Date.now();
    if (now - lastMediaTap.current > DOUBLE_TAP_MS) {
      lastMediaTap.current = now;
      return;
    }
    lastMediaTap.current = 0;
    setLikeBurst((current) => current + 1);
    if (isLiked) return;
    setIsLiked(true);
    setLikesCount((current) => current + 1);
    onToggleLike(true).catch(() => {
      setIsLiked(false);
      setLikesCount((current) => current - 1);
    });
  };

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

  const hasDescription = Boolean(item.description?.trim());

  const stop = (event?: { stopPropagation?: () => void }) => event?.stopPropagation?.();

  return (
    <>
      <View
        style={[styles.page, { height: frame.pageHeight }]}
        testID={`feed-post-${item.recorda_id}`}
      >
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
                <Icon color={colors.neutrals[400]} size={18} source="account" />
              </View>
            )}
          </Pressable>
          <View style={styles.authorCopy}>
            <View style={styles.authorIdentity}>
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
            </View>
            <View style={styles.songMetadata}>
              <MarqueeText style={styles.songTitle} testID="recorda-song-title">
                {item.song_title}
              </MarqueeText>
              <AppText numberOfLines={1} style={styles.songArtist}>
                · {item.song_artist_name}
              </AppText>
            </View>
          </View>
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

        <View
          style={[
            styles.mediaFrame,
            {
              borderRadius: frame.radius,
              // Without a caption, the media takes the lines the caption would use, so posts
              // with and without one fill the page the same way.
              height: frame.height + (hasDescription ? 0 : CAPTION_TEXT_HEIGHT)
            }
          ]}
          testID="recorda-media-frame"
        >
          <Pressable
            accessible={false}
            onPress={handleMediaPress}
            style={styles.media}
            testID="recorda-media-press"
          >
            <RecordaCardMedia
              accessibilityLabel={item.description ?? item.song_title}
              focusKey={focusKey ?? item.recorda_id}
              mediaType={item.media_type}
              mediaUrl={mediaUrl}
              recordaId={item.recorda_id}
            />
          </Pressable>
          {likeBurst > 0 ? <LikeBurst key={likeBurst} /> : null}
          <RecordaSoundControl
            coverUrl={item.song_cover_url}
            hasPreview={Boolean(item.song_preview_url)}
            recordaId={item.recorda_id}
            variant="disc"
          />
          {item.theme ? (
            <View pointerEvents="none" style={styles.themeBadge}>
              <ThemeChip testID={`recorda-theme-${item.recorda_id}`} title={item.theme.title} />
            </View>
          ) : null}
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
            <Icon color={ACTION_COLOR} size={ACTION_ICON_SIZE} source="chat-outline" />
            <Animated.View style={{ opacity: commentsOpacity }}>
              {commentCount ? (
                <AppText style={styles.actionCount}>{commentCount}</AppText>
              ) : comments.isSuccess ? (
                <AppText numberOfLines={1} style={styles.commentActionLabel}>
                  {t("feed.commentPreview.empty")}
                </AppText>
              ) : null}
            </Animated.View>
          </Pressable>
          {onShare ? (
            <Pressable
              accessibilityLabel={t("feed.share")}
              accessibilityRole="button"
              hitSlop={6}
              onPress={(event) => {
                stop(event);
                onShare();
              }}
              style={[styles.action, styles.share]}
              testID={`feed-share-button-${item.recorda_id}`}
            >
              <Icon color={ACTION_COLOR} size={ACTION_ICON_SIZE} source="export-variant" />
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.caption,
            // A caption keeps the whole space under the media and fills it (see FittedCaption).
            !firstComment && !hasDescription && styles.captionCompact,
            !hasDescription && {
              height:
                (firstComment ? MEDIA_CAPTION_HEIGHT : CAPTION_COMPACT_HEIGHT) - CAPTION_TEXT_HEIGHT
            }
          ]}
        >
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
                <Prefix prefix={`@${item.author.username}`} style={styles.captionAuthor} />
                {item.description}
              </AppText>
            </ScrollView>
          ) : hasDescription ? (
            // Every line that fits above the comment and the date; "… mais" when it doesn't.
            <FittedCaption
              // Until the comments load, room is kept for one: the caption may then grow,
              // never shrink under the reader's eyes.
              maxLines={captionLines(!(comments.isSuccess && !firstComment))}
              onExpand={() => setIsCaptionOpen(true)}
              // Whose words these are, as on Instagram: the author's name opens the caption.
              prefix={`@${item.author.username}`}
              prefixStyle={styles.captionAuthor}
              style={styles.description}
              testID="recorda-caption"
              text={item.description ?? ""}
            />
          ) : null}

          {isCaptionOpen || !firstComment ? null : (
            <Animated.View style={{ opacity: commentsOpacity }}>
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
                <View style={styles.commentLine}>
                  <AppText numberOfLines={1} style={styles.commentAuthor}>
                    @{firstComment.username}
                  </AppText>
                  <AppText numberOfLines={1} style={styles.commentText}>
                    {firstComment.content}
                  </AppText>
                </View>
                {/* Words rather than an arrow: the comments open in a sheet from below,
                    not on a screen to the side. */}
                {commentCount ? (
                  <AppText numberOfLines={1} style={styles.commentViewAll}>
                    {t("feed.commentPreview.open", { count: commentCount })}
                  </AppText>
                ) : null}
              </Pressable>
            </Animated.View>
          )}
          <AppText numberOfLines={1} style={styles.postDate}>
            {formattedDate}
          </AppText>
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
          onSaveToGallery={
            onSaveToGallery
              ? () => {
                  closeMenu();
                  onSaveToGallery();
                }
              : undefined
          }
          ownership={ownership}
        />
      ) : null}
    </>
  );
}

/** The big heart a double tap pops over the media, then fades. */
function LikeBurst() {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.sequence([
      Animated.spring(progress, { friction: 4, tension: 160, toValue: 1, useNativeDriver: true }),
      Animated.delay(350),
      Animated.timing(progress, { duration: 200, toValue: 2, useNativeDriver: true })
    ]).start();
  }, [progress]);

  return (
    <View pointerEvents="none" style={styles.burst} testID="recorda-like-burst">
      <Animated.View
        style={{
          opacity: progress.interpolate({ inputRange: [0, 0.2, 1, 2], outputRange: [0, 1, 1, 0] }),
          transform: [
            {
              scale: progress.interpolate({ inputRange: [0, 1, 2], outputRange: [0.4, 1, 1.15] })
            }
          ]
        }}
      >
        <AnimatedHeart color={colors.neutrals[100]} liked size={BURST_HEART_SIZE} />
      </Animated.View>
    </View>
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
  onSaveToGallery,
  ownership
}: Readonly<{
  anchor: MenuAnchor | null;
  onClose: () => void;
  onDelete?: () => void;
  onReport: () => void;
  onSaveToGallery?: () => void;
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
        {ownership === "own" && onSaveToGallery ? (
          <Pressable
            accessibilityRole="button"
            onPress={onSaveToGallery}
            style={styles.menuItem}
            testID="recorda-card-menu-save"
          >
            <Icon color={colors.neutrals[200]} size={MENU_ICON_SIZE} source="download-outline" />
            <AppText style={styles.menuLabel}>{t("publishedRecorda.saveToGallery")}</AppText>
          </Pressable>
        ) : null}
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

  const image = (
    <Image
      accessibilityLabel={accessibilityLabel}
      contentFit="cover"
      source={source}
      style={styles.media}
      testID="recorda-media-image"
      transition={150}
    />
  );

  return Platform.OS === "ios" ? <ZoomableMedia>{image}</ZoomableMedia> : image;
}

const MAX_ZOOM = 3;

/**
 * Pinch to zoom inside the frame, with iOS's own scroll view zoom (no gesture library), and
 * back to 1x as soon as the fingers lift. At 1x nothing scrolls or bounces, so a vertical
 * swipe still pages the feed, and a tap still reaches the card (double tap to like).
 */
function ZoomableMedia({ children }: Readonly<{ children: ReactNode }>) {
  const zoom = useRef<ComponentRef<typeof ScrollView>>(null);
  const [size, setSize] = useState({ height: 0, width: 0 });

  return (
    <ScrollView
      alwaysBounceHorizontal={false}
      alwaysBounceVertical={false}
      bounces={false}
      bouncesZoom
      contentContainerStyle={styles.media}
      maximumZoomScale={MAX_ZOOM}
      minimumZoomScale={1}
      onLayout={(event) => setSize(event.nativeEvent.layout)}
      // iOS reports the end of a pinch as the end of a drag.
      onScrollEndDrag={(event) => {
        if ((event.nativeEvent.zoomScale ?? 1) > 1) {
          zoom.current?.scrollResponderZoomTo({ ...size, animated: true, x: 0, y: 0 });
        }
      }}
      pinchGestureEnabled
      ref={zoom}
      // The feed keeps the status bar tap that scrolls back to the top.
      scrollsToTop={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      style={styles.media}
      testID="recorda-media-zoom"
    >
      {children}
    </ScrollView>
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

const CAPTION_PADDING_TOP = 10;
const CAPTION_LINE_HEIGHT = 20;
/** The date line under the caption, with its margin. */
const CAPTION_DATE_HEIGHT = 18;
const COMMENT_PREVIEW_HEIGHT = 36;

/** Caption lines that fit under the media, above the comment preview (if any) and the date. */
export function captionLines(hasComment: boolean) {
  const free =
    MEDIA_CAPTION_HEIGHT -
    CAPTION_PADDING_TOP -
    CAPTION_DATE_HEIGHT -
    DESCRIPTION_MARGIN -
    (hasComment ? COMMENT_PREVIEW_HEIGHT : 0);
  return Math.max(2, Math.floor(free / CAPTION_LINE_HEIGHT));
}

/** Two caption lines and their margin: what a post without a caption gives to its media. */
const CAPTION_TEXT_HEIGHT = 44;
const DESCRIPTION_MARGIN = CAPTION_TEXT_HEIGHT - 40;
/** Caption block without a comment preview. */
const CAPTION_COMPACT_HEIGHT = 76;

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
  authorRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    height: MEDIA_AUTHOR_HEIGHT,
    paddingBottom: 8,
    paddingHorizontal: 4,
    paddingTop: 4
  },
  authorCopy: {
    flex: 1,
    minWidth: 0
  },
  authorIdentity: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minWidth: 0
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
  burst: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  caption: {
    height: MEDIA_CAPTION_HEIGHT,
    paddingHorizontal: 5,
    paddingTop: CAPTION_PADDING_TOP
  },
  captionAuthor: {
    color: AUTHOR_COLOR,
    fontFamily: fontFamily.primary.semiBold
  },
  captionCompact: {
    height: CAPTION_COMPACT_HEIGHT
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
  commentActionLabel: {
    color: "#9EB6A8",
    fontSize: 11
  },
  commentLine: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5
  },
  commentPreview: {
    gap: 2,
    justifyContent: "center",
    minHeight: COMMENT_PREVIEW_HEIGHT
  },
  commentViewAll: {
    color: "#7B9D8B",
    fontSize: 11
  },
  commentText: {
    color: "#9EB6A8",
    flex: 1,
    fontSize: 11
  },
  postDate: {
    color: "#91A99E",
    flexShrink: 1,
    fontSize: 11,
    marginTop: 2
  },
  themeBadge: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 999,
    left: 12,
    maxWidth: "70%",
    position: "absolute",
    top: 12
  },
  description: {
    color: "#F2F8F5",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: DESCRIPTION_MARGIN,
    minHeight: 40
  },
  mediaFrame: {
    backgroundColor: "#172B24",
    borderColor: withOpacity("#CAFFF1", 0.14),
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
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
  // The title scrolls when it doesn't fit; the artist keeps its room, up to a cap.
  songArtist: {
    color: "#8EA99B",
    flexShrink: 0,
    maxWidth: "45%",
    fontSize: 10
  },
  songMetadata: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    marginTop: 2,
    minWidth: 0
  },
  songTitle: {
    color: "#B4CDC0",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 10
  },
  username: {
    color: AUTHOR_COLOR,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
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
