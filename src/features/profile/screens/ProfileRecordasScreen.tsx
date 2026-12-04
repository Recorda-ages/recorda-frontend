import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, type ListViewToken, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import {
  Button,
  ErrorState,
  GlassBackground,
  VIGNETTE_BASE_COLOR,
  ScreenHeader,
  useToast
} from "@/components/ui";
import { CommentsSheet } from "@/features/feed/components/CommentsSheet";
import { DeleteRecordaDialog } from "@/features/feed/components/DeleteRecordaDialog";
import { RecordaCard, type RecordaOwnership } from "@/features/feed/components/RecordaCard";
import { useDeleteRecordaMutation } from "@/features/feed/hooks/useDeleteRecordaMutation";
import { useRecordaDetails } from "@/features/feed/hooks/useRecordaDetails";
import { useRecordaLikeMutation } from "@/features/feed/hooks/useRecordaLikeMutation";
import { useFeedAudioActions } from "@/features/feed/state/FeedAudioContext";
import { recordaDetailToFeedItem, useFeed } from "@/features/feed/state/FeedContext";
import type { FeedItem } from "@/features/feed/types";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useReportDialog } from "@/features/moderation";
import { saveMediaToGallery } from "@/features/share/services/cardExport";
import { ScreenVisibilityProvider } from "@/hooks/ScreenVisibilityContext";
import { useMediaFrame } from "@/hooks/useAppLayout";
import { useScreenFocused } from "@/hooks/useScreenFocused";
import { resolveApiAssetUrl } from "@/services/api";
import { colors, spacing } from "@/theme";

import { useProfileRecordas } from "../hooks/useProfileRecordas";
import type { RecordaGridItem } from "../types";

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 70 };

/**
 * A profile's Recordas as a Feed: one per page, opened at the one tapped in the profile
 * grid. Only the signed-in user's own Recordas can be shared or deleted; others' can be
 * reported, as in the Feed. The grid only carries thumbnails, so each page loads its Recorda (the one
 * on screen and the next) and shows the Feed card once it arrives.
 */
export function ProfileRecordasScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, "ProfileRecordas">>();
  const frame = useMediaFrame();
  const isScreenFocused = useScreenFocused(navigation);
  const recordas = useProfileRecordas(params.userId);
  const { deletedIds } = useFeed();
  const { setActivePreview } = useFeedAudioActions();
  const currentUserId = useCurrentUser()?.user_id;
  const isOwn = currentUserId === params.userId;
  const ownership: RecordaOwnership = !currentUserId ? "unknown" : isOwn ? "own" : "other";
  const { openReport, reportDialog } = useReportDialog();
  const items = useMemo(
    () =>
      (recordas.data?.pages.flatMap((page) => page.items) ?? []).filter(
        (item) => !deletedIds.includes(item.recorda_id)
      ),
    [deletedIds, recordas.data]
  );
  // Read once: the list opens there and then scrolls freely.
  const [initialIndex] = useState(() =>
    Math.max(
      0,
      items.findIndex((item) => item.recorda_id === params.recordaId)
    )
  );
  const [focusedIndex, setFocusedIndex] = useState(initialIndex);
  const [commentsFor, setCommentsFor] = useState<FeedItem | null>(null);
  const [toDelete, setToDelete] = useState<FeedItem | null>(null);
  const likeMutation = useRecordaLikeMutation();
  const deleteRecorda = useDeleteRecordaMutation(() => setToDelete(null));
  const { showToast } = useToast();

  // Only here, on the user's own Recordas: their photo or video goes to the gallery.
  const saveToGallery = (recorda: FeedItem) => {
    const mediaType = recorda.media_type === "VIDEO" ? "video" : "photo";
    saveMediaToGallery(resolveApiAssetUrl(recorda.media_url), mediaType)
      .then((result) =>
        showToast(
          t(
            result === "saved"
              ? "publishedRecorda.savedToGallery"
              : "publishedRecorda.saveToGalleryPermission"
          )
        )
      )
      .catch(() => showToast(t("publishedRecorda.saveToGalleryError")));
  };

  const handleViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const index = viewableItems[0]?.index;
    if (index != null) setFocusedIndex(index);
  }, []);

  const renderItem = ({ item, index }: { item: RecordaGridItem; index: number }) => (
    <ProfileRecordaPage
      // Loads the page on screen and the next one, so a swipe lands on a ready card.
      active={index === focusedIndex}
      load={index >= focusedIndex - 1 && index <= focusedIndex + 1}
      onComment={setCommentsFor}
      onDelete={setToDelete}
      onOpenProfile={(userId) => navigation.navigate("UserProfile", { userId }, { pop: true })}
      onReport={(recorda) => openReport({ recordaId: recorda.recorda_id, type: "RECORDA" })}
      onSaveToGallery={isOwn ? saveToGallery : undefined}
      onShare={
        isOwn
          ? (recorda) =>
              navigation.navigate("ShareCard", {
                artistName: recorda.song_artist_name,
                coverUrl: recorda.song_cover_url || null,
                description: recorda.description,
                mediaUri: resolveApiAssetUrl(recorda.media_url),
                mediaType: recorda.media_type === "VIDEO" ? "video" : "photo",
                songTitle: recorda.song_title
              })
          : undefined
      }
      ownership={ownership}
      onToggleLike={async (recordaId, liked) => {
        await likeMutation.mutateAsync({ isLiked: liked, recordaId });
      }}
      pageHeight={frame.pageHeight}
      recordaId={item.recorda_id}
      setActivePreview={setActivePreview}
    />
  );

  return (
    <ScreenVisibilityProvider visible={isScreenFocused}>
      <View style={styles.screen} testID="profile-recordas-screen">
        <GlassBackground />
        <SafeAreaView edges={["top"]} style={styles.content}>
          <ScreenHeader
            backLabel={t("publishedRecorda.back")}
            onBack={() => navigation.goBack()}
            title={
              isOwn
                ? t("profileRecordas.title")
                : params.username
                  ? t("profileRecordas.titleOf", { username: params.username })
                  : t("profileRecordas.titleOther")
            }
          />
          {recordas.isError && items.length === 0 ? (
            <View style={styles.feedback}>
              <ErrorState message={t("feed.loadError")} />
              <Button
                label={t("feed.retry")}
                onPress={() => void recordas.refetch()}
                variant="secondary"
              />
            </View>
          ) : (
            <FlatList
              data={items}
              decelerationRate="fast"
              getItemLayout={(_data, index) => ({
                index,
                length: frame.pageHeight,
                offset: frame.pageHeight * index
              })}
              initialScrollIndex={initialIndex}
              keyExtractor={(item) => item.recorda_id}
              ListFooterComponent={
                recordas.isFetchingNextPage ? (
                  <ActivityIndicator color={colors.primary[500]} style={styles.footer} />
                ) : undefined
              }
              onEndReached={() => {
                if (recordas.hasNextPage && !recordas.isFetchingNextPage) {
                  void recordas.fetchNextPage();
                }
              }}
              onEndReachedThreshold={0.5}
              onViewableItemsChanged={handleViewable}
              pagingEnabled
              renderItem={renderItem}
              showsVerticalScrollIndicator={false}
              style={{ flexGrow: 0, height: frame.pageHeight }}
              testID="profile-recordas-list"
              viewabilityConfig={VIEWABILITY_CONFIG}
              windowSize={3}
            />
          )}
        </SafeAreaView>
        {commentsFor ? (
          <CommentsSheet
            authorId={commentsFor.author.user_id}
            onClose={() => setCommentsFor(null)}
            onOpenProfile={(userId) => {
              setCommentsFor(null);
              navigation.navigate("UserProfile", { userId }, { pop: true });
            }}
            recordaId={commentsFor.recorda_id}
            visible
          />
        ) : null}
        <DeleteRecordaDialog
          error={deleteRecorda.isError}
          onCancel={() => {
            if (!deleteRecorda.isPending) setToDelete(null);
          }}
          onConfirm={() => {
            if (toDelete && !deleteRecorda.isPending) {
              deleteRecorda.mutate({
                ownerId: params.userId,
                recordaId: toDelete.recorda_id
              });
            }
          }}
          submitting={deleteRecorda.isPending}
          visible={toDelete !== null}
        />
        {reportDialog}
      </View>
    </ScreenVisibilityProvider>
  );
}

type ProfileRecordaPageProps = Readonly<{
  active: boolean;
  load: boolean;
  onComment: (item: FeedItem) => void;
  onDelete: (item: FeedItem) => void;
  onOpenProfile: (userId: string) => void;
  onReport: (item: FeedItem) => void;
  /** Only for the signed-in user's own Recordas. */
  onSaveToGallery?: (item: FeedItem) => void;
  /** Only for the signed-in user's own Recordas. */
  onShare?: (item: FeedItem) => void;
  onToggleLike: (recordaId: string, liked: boolean) => Promise<void>;
  ownership: RecordaOwnership;
  pageHeight: number;
  recordaId: string;
  setActivePreview: ReturnType<typeof useFeedAudioActions>["setActivePreview"];
}>;

function ProfileRecordaPage({
  active,
  load,
  onComment,
  onDelete,
  onOpenProfile,
  onReport,
  onSaveToGallery,
  onShare,
  onToggleLike,
  ownership,
  pageHeight,
  recordaId,
  setActivePreview
}: ProfileRecordaPageProps) {
  const { t } = useTranslation();
  const details = useRecordaDetails(recordaId, load);
  const item = useMemo(
    () => (details.data ? recordaDetailToFeedItem(details.data) : null),
    [details.data]
  );

  // The page on screen owns the song preview, as the focused card does in the Feed.
  useEffect(() => {
    if (active && item) {
      setActivePreview(item.recorda_id, item.song_preview_url ?? null, {
        waitForMedia: item.media_type === "VIDEO"
      });
    }
  }, [active, item, setActivePreview]);

  if (!item) {
    return (
      <View style={[styles.page, { height: pageHeight }]} testID={`profile-recorda-${recordaId}`}>
        {details.isError ? (
          <View style={styles.feedback}>
            <ErrorState message={t("feed.loadError")} />
            <Button
              label={t("feed.retry")}
              onPress={() => void details.refetch()}
              variant="secondary"
            />
          </View>
        ) : (
          <ActivityIndicator color={colors.primary[500]} />
        )}
      </View>
    );
  }

  return (
    <RecordaCard
      item={item}
      onAuthorPress={() => onOpenProfile(item.author.user_id)}
      onComment={() => onComment(item)}
      onDelete={() => onDelete(item)}
      onReport={() => onReport(item)}
      onSaveToGallery={onSaveToGallery ? () => onSaveToGallery(item) : undefined}
      onShare={onShare ? () => onShare(item) : undefined}
      onToggleLike={(liked) => onToggleLike(item.recorda_id, liked)}
      ownership={ownership}
    />
  );
}

const styles = StyleSheet.create({
  content: { flex: 1 },
  feedback: { gap: spacing[3], padding: spacing[4] },
  footer: { paddingVertical: spacing[4] },
  page: { alignItems: "center", justifyContent: "center" },
  screen: { backgroundColor: VIGNETTE_BASE_COLOR, flex: 1, overflow: "hidden" }
});
