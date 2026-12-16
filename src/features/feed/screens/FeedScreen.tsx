import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useQueryClient } from "@tanstack/react-query";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { type ComponentRef, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListViewToken
} from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import type { MainTabParamList, RootStackParamList } from "@/app/navigation/RootNavigator";
import { Button, ErrorState, GlassBackground, Loading, VIGNETTE_BASE_COLOR } from "@/components/ui";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ScreenVisibilityProvider } from "@/hooks/ScreenVisibilityContext";
import { useScreenFocused } from "@/hooks/useScreenFocused";
import { TodayThemeBar, useTodayTheme } from "@/features/daily-theme";
import { MediaFrameExtraTopContext, THEME_ROW_HEIGHT, useMediaFrame } from "@/hooks/useAppLayout";
import { useReportDialog } from "@/features/moderation";
import { useNotifications } from "@/features/notifications";
import {
  type TimelineEntry,
  type TrendResponse,
  TrendStoryPost,
  useCurrentTrend,
  useTimeline,
  useTrendPostController
} from "@/features/trends";
import { resolveApiAssetUrl } from "@/services/api";
import { spacing } from "@/theme";

import { CommentsSheet } from "../components/CommentsSheet";
import { FeedEmptyState } from "../components/FeedEmptyState";
import { FeedHeader } from "../components/FeedHeader";
import { FeedTrendButton } from "../components/FeedTrendButton";
import { FEED_TABS, FeedTabs } from "../components/FeedTabs";
import { DeleteRecordaDialog } from "../components/DeleteRecordaDialog";
import {
  RecordaCard,
  recordaCommentsQuery,
  type RecordaOwnership
} from "../components/RecordaCard";
import { useDeleteRecordaMutation } from "../hooks/useDeleteRecordaMutation";
import { useRecordaLikeMutation } from "../hooks/useRecordaLikeMutation";
import { useFeedAudioActions } from "../state/FeedAudioContext";
import { useFeed } from "../state/FeedContext";
import type { FeedItem, FeedTab } from "../types";

// 70% visível é o limiar que evita trocar a música a cada pixel do scroll:
// um card só assume o áudio quando domina a tela de fato.
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 70 };

const PAGER_SETTLE_FALLBACK_MS = 450;
const LIST_IDLE_SETTLE_MS = 250;
/** Posts after the one on screen whose comments are fetched ahead of time. */
const COMMENTS_PREFETCH_AHEAD = 2;

// The same Recorda can be in both tabs; only the card in the active tab takes focus
// (plays its video), while the song, keyed by the Recorda, carries on across tabs.
function focusKeyFor(tab: FeedTab, item: FeedItem) {
  return `${tab}:${item.recorda_id}`;
}

function previewOptions(tab: FeedTab, item: FeedItem) {
  return { focusKey: focusKeyFor(tab, item), waitForMedia: item.media_type === "VIDEO" };
}

/** What a feed list shows: every loaded page, minus the Recordas deleted meanwhile. */
function visibleEntries(
  query: { data?: { pages: { items: TimelineEntry[] }[] } },
  deletedIds: string[]
) {
  return (
    query.data?.pages
      .flatMap((page) => page.items)
      .filter(
        (entry) => entry.kind !== "RECORDA" || !deletedIds.includes(entry.recorda.recorda_id)
      ) ?? []
  );
}

/** A Recorda and a trend post may share an id, so list keys carry the kind. */
function entryKey(entry: TimelineEntry) {
  return entry.kind === "RECORDA"
    ? `recorda:${entry.recorda.recorda_id}`
    : `trend:${entry.trend_response.response_id}`;
}

type TrendHandlers = ReturnType<ReturnType<typeof useTrendPostController>["handlersFor"]>;

type FeedRowProps = Readonly<{
  /** Undefined while the signed-in user isn't in the cache. */
  currentUserId: string | undefined;
  entry: TimelineEntry;
  pageHeight: number;
  pageWidth: number;
  trendHandlersFor: (response: TrendResponse) => TrendHandlers;
  onComment: (item: FeedItem) => void;
  onDelete: (item: FeedItem) => void;
  onOpenAuthor: (userId: string) => void;
  onReport: (item: FeedItem) => void;
  /** Only the signed-in user's own Recordas get it. */
  onShare: (item: FeedItem) => void;
  onToggleLike: (recordaId: string, liked: boolean) => Promise<void>;
  tab: FeedTab;
}>;

function ownershipOf(item: FeedItem, currentUserId: string | undefined): RecordaOwnership {
  if (!currentUserId) return "unknown";
  return item.author.user_id === currentUserId ? "own" : "other";
}

// Memoized with stable callbacks so a screen re-render (tab change, new notification,
// query update) doesn't re-render every visible card in both lists.
const FeedRow = memo(function FeedRow({
  currentUserId,
  entry,
  onComment,
  onDelete,
  onOpenAuthor,
  onReport,
  onShare,
  onToggleLike,
  pageHeight,
  pageWidth,
  tab,
  trendHandlersFor
}: FeedRowProps) {
  if (entry.kind === "TREND_RESPONSE") {
    // Trend posts have no song: focusing one silences the preview (see applyFocus).
    return (
      <TrendStoryPost
        height={pageHeight}
        response={entry.trend_response}
        width={pageWidth - 32}
        {...trendHandlersFor(entry.trend_response)}
      />
    );
  }
  const item = entry.recorda;
  return (
    <RecordaCard
      focusKey={focusKeyFor(tab, item)}
      item={item}
      onAuthorPress={() => onOpenAuthor(item.author.user_id)}
      onComment={() => onComment(item)}
      onDelete={() => onDelete(item)}
      onReport={() => onReport(item)}
      onShare={ownershipOf(item, currentUserId) === "own" ? () => onShare(item) : undefined}
      onToggleLike={(liked) => onToggleLike(item.recorda_id, liked)}
      ownership={ownershipOf(item, currentUserId)}
    />
  );
});

export function FeedScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { width: pageWidth } = useWindowDimensions();
  // One post per page, its media in the rectangle the camera frames shots in.
  const { data: todayTheme } = useTodayTheme();
  // The trend of the week sits in the Feed's top bar so nobody has to look for it.
  const { data: currentTrend } = useCurrentTrend();
  // The theme row sits under the tabs; the camera has the same one, so both frames line up.
  const themeRowHeight = todayTheme ? THEME_ROW_HEIGHT : 0;
  const frame = useMediaFrame(themeRowHeight);
  const [commentsFor, setCommentsFor] = useState<FeedItem | null>(null);
  const { deletedIds } = useFeed();
  const { setActivePreview } = useFeedAudioActions();
  const [activeTab, setActiveTab] = useState<FeedTab>("geral");
  // Only the active tab's feed is fetched, except mid-swipe: then the incoming page is
  // enabled too so it isn't blank while dragged in (and stays cached afterwards).
  const [isSwiping, setIsSwiping] = useState(false);
  const [pullRefreshingTab, setPullRefreshingTab] = useState<FeedTab | null>(null);
  // Recordas and trend posts together; falls back to the old feeds on a server without it.
  const generalFeedQuery = useTimeline("general", activeTab === "geral" || isSwiping);
  const followingFeedQuery = useTimeline("following", activeTab === "following" || isSwiping);
  const { handlersFor: trendHandlersFor, overlays: trendOverlays } = useTrendPostController();
  const { mutateAsync: toggleRecordaLike } = useRecordaLikeMutation();
  const unreadCount = useNotifications().data?.pages[0]?.unread_count ?? 0;
  const currentUser = useCurrentUser();
  const currentUserId = currentUser?.user_id;
  const { openReport, reportDialog } = useReportDialog();
  const [recordaToDelete, setRecordaToDelete] = useState<FeedItem | null>(null);
  const deleteRecorda = useDeleteRecordaMutation(() => setRecordaToDelete(null));
  const { reset: resetDeleteRecorda } = deleteRecorda;

  const queryClient = useQueryClient();
  // What each list shows, read when a post comes into view to prefetch the next ones.
  const itemsByTab = useRef<Record<FeedTab, TimelineEntry[]>>({ following: [], geral: [] });
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const listRefs = useRef<Record<FeedTab, FlatList<TimelineEntry> | null>>({
    following: null,
    geral: null
  });
  // Horizontal offset of the pager, read by the tab indicator on the native thread.
  const [scrollX] = useState(() => new Animated.Value(0));
  // Memoized: a new node every render would make the tab indicators re-attach their animation.
  const pagerPosition = useMemo(
    () => (pageWidth > 0 ? Animated.divide(scrollX, pageWidth) : scrollX),
    [pageWidth, scrollX]
  );

  // The Feed stays mounted under every screen opened from it; its video must not keep going.
  const isScreenFocused = useScreenFocused(navigation);

  // As duas listas ficam montadas, então ambas disparam viewability. Cada handler
  // armazena a Recorda em foco da sua aba e só entrega o áudio se for a ativa. Ao
  // trocar de aba, o áudio passa para a aba que veio para a frente assim que a
  // página termina de rolar.
  const activeTabRef = useRef(activeTab);
  const focusedCardByTab = useRef<Record<FeedTab, TimelineEntry | null>>({
    geral: null,
    following: null
  });

  const handleToggleLike = useCallback(
    async (recordaId: string, liked: boolean) => {
      await toggleRecordaLike({ isLiked: liked, recordaId });
    },
    [toggleRecordaLike]
  );

  const handleCardReport = useCallback(
    (item: FeedItem) => openReport({ recordaId: item.recorda_id, type: "RECORDA" }),
    [openReport]
  );

  const handleCardDelete = useCallback(
    (item: FeedItem) => {
      resetDeleteRecorda();
      setRecordaToDelete(item);
    },
    [resetDeleteRecorda]
  );

  const handleCardComment = useCallback((item: FeedItem) => setCommentsFor(item), []);

  const handleCardShare = useCallback(
    (item: FeedItem) =>
      navigation.navigate("ShareCard", {
        artistName: item.song_artist_name,
        coverUrl: item.song_cover_url || null,
        description: item.description,
        mediaType: item.media_type === "VIDEO" ? "video" : "photo",
        mediaUri: resolveApiAssetUrl(item.media_url),
        songTitle: item.song_title
      }),
    [navigation]
  );

  // The profile screen sends the signed-in user on to "Profile", so no check is needed here.
  const handleAuthorPress = useCallback(
    (userId: string) => navigation.navigate("UserProfile", { userId }, { pop: true }),
    [navigation]
  );

  const renderItemByTab = useMemo(() => {
    const renderFor = (tab: FeedTab) =>
      function renderItem({ item }: { item: TimelineEntry }) {
        return (
          <FeedRow
            currentUserId={currentUserId}
            entry={item}
            onComment={handleCardComment}
            onDelete={handleCardDelete}
            onOpenAuthor={handleAuthorPress}
            onReport={handleCardReport}
            onShare={handleCardShare}
            onToggleLike={handleToggleLike}
            pageHeight={frame.pageHeight}
            pageWidth={pageWidth}
            tab={tab}
            trendHandlersFor={trendHandlersFor}
          />
        );
      };
    return { following: renderFor("following"), geral: renderFor("geral") };
  }, [
    currentUserId,
    frame.pageHeight,
    handleAuthorPress,
    handleCardComment,
    handleCardDelete,
    handleCardReport,
    handleCardShare,
    handleToggleLike,
    pageWidth,
    trendHandlersFor
  ]);

  const applyFocus = useCallback(
    (focusedEntry: TimelineEntry | null) => {
      const focused = focusedEntry?.kind === "RECORDA" ? focusedEntry.recorda : null;
      if (focused) {
        setActivePreview(
          focused.recorda_id,
          focused.song_preview_url,
          previewOptions(activeTabRef.current, focused)
        );
      } else {
        setActivePreview("", null);
      }
    },
    [setActivePreview]
  );

  // Switching audio and video mid-scroll puts native work on the frames of the
  // scroll itself, which is what stutters. While a list is moving the new focus
  // is only recorded, and it's applied once the scroll settles.
  const isListScrolling = useRef(false);
  const hasMomentum = useRef(false);
  const dragSettleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleSettleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDragging = useRef(false);
  // A tapped tab scrolls the pager programmatically. Handing audio/video over at the
  // same time (a video tab mounts a native player) blocks the main thread through the
  // scroll animation, and iOS then just jumps to the end. So, like a swipe, the
  // handover waits for the pager to settle.
  const isPagerAnimating = useRef(false);

  const takeFocus = useCallback(
    (tab: FeedTab, viewableItems: ListViewToken[]) => {
      const focused = (viewableItems[0]?.item as TimelineEntry | undefined) ?? null;
      focusedCardByTab.current[tab] = focused;

      // Comments are only read for the post in focus, so the count and "be the first to
      // comment" showed up late on every swipe. The post coming into view and the next
      // ones are fetched now, while the list is still moving.
      const index = viewableItems[0]?.index;
      if (index != null) {
        for (const entry of itemsByTab.current[tab].slice(
          index,
          index + 1 + COMMENTS_PREFETCH_AHEAD
        )) {
          if (entry.kind === "RECORDA") {
            void queryClient.prefetchQuery(recordaCommentsQuery(entry.recorda.recorda_id));
          }
        }
      }

      if (activeTabRef.current !== tab || isListScrolling.current || isPagerAnimating.current) {
        return;
      }

      applyFocus(focused);
    },
    [applyFocus, queryClient]
  );

  const settleListScroll = useCallback(() => {
    if (idleSettleTimer.current) clearTimeout(idleSettleTimer.current);
    idleSettleTimer.current = null;
    isListScrolling.current = false;
    hasMomentum.current = false;
    applyFocus(focusedCardByTab.current[activeTabRef.current]);
  }, [applyFocus]);

  const listScrollHandlers = useMemo(
    () => ({
      onMomentumScrollBegin: () => {
        hasMomentum.current = true;
      },
      onMomentumScrollEnd: settleListScroll,
      // iOS sends no end event when a fling is stopped by a tap, which left the list
      // "scrolling" and the card it stopped on silent. A pause in scroll events settles it.
      onScroll: () => {
        if (!isListScrolling.current) return;
        if (idleSettleTimer.current) clearTimeout(idleSettleTimer.current);
        idleSettleTimer.current = setTimeout(() => {
          idleSettleTimer.current = null;
          // A finger resting mid-drag isn't a settled list.
          if (isListScrolling.current && !isDragging.current) settleListScroll();
        }, LIST_IDLE_SETTLE_MS);
      },
      onScrollBeginDrag: () => {
        isListScrolling.current = true;
        isDragging.current = true;
        hasMomentum.current = false;
      },
      onScrollEndDrag: () => {
        isDragging.current = false;
        // A release without a fling never fires momentum events; wait a beat to see
        // whether momentum starts before treating the scroll as settled.
        if (dragSettleTimer.current) clearTimeout(dragSettleTimer.current);
        dragSettleTimer.current = setTimeout(() => {
          dragSettleTimer.current = null;
          if (!hasMomentum.current && isListScrolling.current) settleListScroll();
        }, 60);
      }
    }),
    [settleListScroll]
  );

  const pagerSettleFallback = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pagerTargetTab = useRef<FeedTab | null>(null);

  const finishPagerAnimation = useCallback(
    (settledTab?: FeedTab) => {
      if (pagerSettleFallback.current) clearTimeout(pagerSettleFallback.current);
      pagerSettleFallback.current = null;
      const tab = settledTab ?? pagerTargetTab.current;
      pagerTargetTab.current = null;
      if (tab) {
        activeTabRef.current = tab;
        setActiveTab(tab);
      }
      if (!isPagerAnimating.current) return;
      isPagerAnimating.current = false;
      applyFocus(focusedCardByTab.current[activeTabRef.current]);
    },
    [applyFocus]
  );

  useEffect(
    () => () => {
      if (pagerSettleFallback.current) clearTimeout(pagerSettleFallback.current);
      if (dragSettleTimer.current) clearTimeout(dragSettleTimer.current);
      if (idleSettleTimer.current) clearTimeout(idleSettleTimer.current);
    },
    []
  );

  // A tap only starts the native scroll. Changing the active tab re-renders this whole
  // screen, and doing that at the same time blocked the main thread through iOS's
  // time-based scroll animation: it stalled, then jumped to the end. Like a swipe, the
  // tab (queries, audio, video) switches once the pager has settled.
  const selectTab = (tab: FeedTab) => {
    if (tab === (pagerTargetTab.current ?? activeTab)) return;
    isPagerAnimating.current = true;
    pagerTargetTab.current = tab;
    pagerRef.current?.scrollTo({ animated: true, x: FEED_TABS.indexOf(tab) * pageWidth });
    // The settle event is the normal path; this covers a scroll that never reports one.
    if (pagerSettleFallback.current) clearTimeout(pagerSettleFallback.current);
    pagerSettleFallback.current = setTimeout(
      () => finishPagerAnimation(),
      PAGER_SETTLE_FALLBACK_MS
    );
  };

  const handlePagerSettled = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIsSwiping(false);
    let settledTab: FeedTab | undefined;
    if (pageWidth > 0) {
      const page = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
      settledTab = FEED_TABS[Math.min(Math.max(page, 0), FEED_TABS.length - 1)];
    }
    finishPagerAnimation(settledTab);
  };

  useEffect(() => {
    activeTabRef.current = activeTab;
    if (isPagerAnimating.current) return;
    applyFocus(focusedCardByTab.current[activeTab]);
  }, [activeTab, applyFocus]);

  const handleGeralViewable = useCallback(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => takeFocus("geral", viewableItems),
    [takeFocus]
  );

  const handleFollowingViewable = useCallback(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) =>
      takeFocus("following", viewableItems),
    [takeFocus]
  );

  const refreshTab = useCallback(
    (tab: FeedTab) => {
      const query = tab === "geral" ? generalFeedQuery : followingFeedQuery;
      setPullRefreshingTab(tab);
      void Promise.resolve(query.refetch()).finally(() =>
        setPullRefreshingTab((current) => (current === tab ? null : current))
      );
    },
    [followingFeedQuery, generalFeedQuery]
  );

  // Pressing Home while the Feed is already on screen goes back to the first post, or,
  // when already there, refreshes it. On another screen of the tab, the press just pops
  // back to the Feed (the default).
  useEffect(
    () =>
      navigation
        .getParent<BottomTabNavigationProp<MainTabParamList>>()
        ?.addListener("tabPress", () => {
          if (!navigation.isFocused()) return;
          const tab = activeTabRef.current;
          const query = tab === "geral" ? generalFeedQuery : followingFeedQuery;
          const first = query.data?.pages[0]?.items[0];
          const focused = focusedCardByTab.current[tab];
          if (first && focused && entryKey(focused) !== entryKey(first)) {
            listRefs.current[tab]?.scrollToOffset({ animated: true, offset: 0 });
          } else {
            refreshTab(tab);
          }
        }),
    [followingFeedQuery, generalFeedQuery, navigation, refreshTab]
  );

  useEffect(() => {
    itemsByTab.current = {
      following: visibleEntries(followingFeedQuery, deletedIds),
      geral: visibleEntries(generalFeedQuery, deletedIds)
    };
  });

  const renderFeed = (tab: FeedTab, query: typeof generalFeedQuery) => {
    const isActive = activeTab === tab;
    const variant = tab === "geral" ? "general" : "following";
    const items = visibleEntries(query, deletedIds);

    const footer = query.isFetchingNextPage ? (
      <Loading label={t("feed.loadingMore")} />
    ) : query.isFetchNextPageError ? (
      <View style={styles.paginationError}>
        <ErrorState message={t("feed.loadMoreError")} />
        <Button
          label={t("feed.retry")}
          onPress={() => void query.fetchNextPage()}
          variant="secondary"
        />
      </View>
    ) : null;

    return (
      <View
        accessibilityElementsHidden={!isActive}
        importantForAccessibility={isActive ? "auto" : "no-hide-descendants"}
        key={tab}
        style={[styles.panel, { width: pageWidth }]}
        testID={`${variant}-feed-panel`}
      >
        {query.isPending ? <Loading label={t("feed.loading")} /> : null}
        {query.isError && !query.isFetchNextPageError ? (
          <View style={styles.feedback}>
            <ErrorState message={t("feed.loadError")} />
            <Button
              label={t("feed.retry")}
              onPress={() => void query.refetch()}
              variant="secondary"
            />
          </View>
        ) : null}
        {query.isSuccess || items.length > 0 ? (
          <FlatList
            contentContainerStyle={styles.list}
            data={items}
            // One post per gesture: every page is exactly the list's height.
            decelerationRate="fast"
            getItemLayout={(_data, index) => ({
              index,
              length: frame.pageHeight,
              offset: frame.pageHeight * index
            })}
            pagingEnabled
            keyExtractor={entryKey}
            ListEmptyComponent={<FeedEmptyState variant={variant} />}
            ListFooterComponent={footer ?? undefined}
            onEndReached={() => {
              if (
                isActive &&
                query.hasNextPage &&
                !query.isFetching &&
                !query.isFetchNextPageError
              ) {
                void query.fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.4}
            {...listScrollHandlers}
            onRefresh={() => refreshTab(tab)}
            ref={(list) => {
              listRefs.current[tab] = list;
            }}
            // Only a pull shows the spinner. Background refetches (a stale tab re-enabled
            // on switch) used to pop it in and shove the list down mid-transition.
            refreshing={pullRefreshingTab === tab}
            renderItem={renderItemByTab[tab]}
            onViewableItemsChanged={tab === "geral" ? handleGeralViewable : handleFollowingViewable}
            showsVerticalScrollIndicator={false}
            testID={`${variant}-feed-list`}
            viewabilityConfig={VIEWABILITY_CONFIG}
            windowSize={5}
          />
        ) : null}
      </View>
    );
  };

  const generalFeed = renderFeed("geral", generalFeedQuery);
  const followingFeed = renderFeed("following", followingFeedQuery);

  return (
    <View style={styles.screen} testID="feed-screen">
      <StatusBar style="light" />
      <GlassBackground />
      <SafeAreaView edges={["top"]} style={styles.content}>
        <FeedHeader
          leading={
            currentTrend ? (
              <FeedTrendButton
                answered={currentTrend.my_response_id !== null}
                onPress={() =>
                  currentTrend.my_response_id === null
                    ? navigation.navigate("TrendBuild", { trendId: currentTrend.trend_id })
                    : navigation.navigate("TrendPage", { trendId: currentTrend.trend_id })
                }
                title={currentTrend.title}
              />
            ) : null
          }
          onNotificationsPress={() => navigation.navigate("Notifications")}
          tabs={<FeedTabs activeTab={activeTab} onChange={selectTab} position={pagerPosition} />}
          unreadCount={unreadCount}
        />
        {todayTheme ? (
          <TodayThemeBar onPress={() => navigation.navigate("Creation")} title={todayTheme.title} />
        ) : null}
        <Animated.ScrollView
          bounces={false}
          decelerationRate="fast"
          directionalLockEnabled
          horizontal
          onMomentumScrollEnd={handlePagerSettled}
          onScrollBeginDrag={() => setIsSwiping(true)}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
            useNativeDriver: true
          })}
          pagingEnabled
          ref={pagerRef}
          scrollEventThrottle={16}
          showsHorizontalScrollIndicator={false}
          // Ends where the floating tab bar's band starts; the background runs under it.
          style={{ flexGrow: 0, height: frame.pageHeight }}
          testID="feed-pager"
        >
          <ScreenVisibilityProvider visible={isScreenFocused}>
            <MediaFrameExtraTopContext.Provider value={themeRowHeight}>
              {generalFeed}
              {followingFeed}
            </MediaFrameExtraTopContext.Provider>
          </ScreenVisibilityProvider>
        </Animated.ScrollView>
      </SafeAreaView>
      {reportDialog}
      {trendOverlays}
      {commentsFor ? (
        <CommentsSheet
          authorId={commentsFor.author.user_id}
          onClose={() => setCommentsFor(null)}
          onOpenProfile={(userId) => {
            setCommentsFor(null);
            handleAuthorPress(userId);
          }}
          recordaId={commentsFor.recorda_id}
          visible
        />
      ) : null}
      <DeleteRecordaDialog
        error={deleteRecorda.isError}
        onCancel={() => {
          if (!deleteRecorda.isPending) setRecordaToDelete(null);
        }}
        onConfirm={() => {
          if (recordaToDelete && !deleteRecorda.isPending) {
            deleteRecorda.mutate({
              ownerId: currentUserId,
              recordaId: recordaToDelete.recorda_id
            });
          }
        }}
        submitting={deleteRecorda.isPending}
        visible={recordaToDelete !== null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1
  },
  feedback: {
    gap: spacing[3],
    padding: spacing[4]
  },
  list: {
    flexGrow: 1
  },
  paginationError: {
    gap: spacing[3],
    paddingHorizontal: spacing[4]
  },
  panel: {
    flex: 1
  },
  screen: {
    backgroundColor: VIGNETTE_BASE_COLOR,
    flex: 1,
    overflow: "hidden"
  }
});
