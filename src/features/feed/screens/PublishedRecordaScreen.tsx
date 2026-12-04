import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import {
  AppText,
  Button,
  ErrorState,
  GlassBackground,
  VIGNETTE_BASE_COLOR,
  Loading,
  ScreenHeader
} from "@/components/ui";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ScreenVisibilityProvider } from "@/hooks/ScreenVisibilityContext";
import { useScreenFocused } from "@/hooks/useScreenFocused";
import { getSessionGeneration } from "@/services/api/sessionLifecycle";
import { useReportDialog } from "@/features/moderation";
import { colors, spacing } from "@/theme";
import { DeleteCommentDialog } from "@/features/recorda-view/components/DeleteCommentDialog";
import { ApiError, resolveApiAssetUrl } from "@/services/api";

import { CommentsSheet } from "../components/CommentsSheet";
import { DeleteRecordaDialog } from "../components/DeleteRecordaDialog";
import { RecordaCard } from "../components/RecordaCard";
import { RecordaDetailView } from "../components/RecordaDetailView";
import { useRecordaLikeMutation } from "../hooks/useRecordaLikeMutation";
import { useDeleteRecordaMutation } from "../hooks/useDeleteRecordaMutation";
import { useRecordaDetails } from "../hooks/useRecordaDetails";
import { useRecordaComments } from "../hooks/useRecordaComments";
import { useFeedAudioActions } from "../state/FeedAudioContext";
import { feedItemToFeedPost, recordaDetailToFeedItem, useFeed } from "../state/FeedContext";
import type { FeedItem } from "../types";
import { toFeedComment } from "../utils/toFeedComment";

export function PublishedRecordaScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isScreenFocused = useScreenFocused(navigation);
  const { params } = useRoute<RouteProp<RootStackParamList, "PublishedRecorda">>();
  const { posts, likedIds, deletedIds, openFeedItem, setLikeState } = useFeed();
  const { setActivePreview } = useFeedAudioActions();
  const { t } = useTranslation();
  const { openReport, reportDialog } = useReportDialog();
  const snapshot = posts.find((item) => item.id === params.postId);
  const isLocallyDeleted = deletedIds.includes(params.postId);
  const recorda = useRecordaDetails(params.postId, !isLocallyDeleted);
  const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
  const likeMutation = useRecordaLikeMutation();
  const { comments, createComment, removeComment } = useRecordaComments(
    params.postId,
    !isLocallyDeleted
  );
  const removeRecorda = useDeleteRecordaMutation(() => navigation.goBack());
  const remoteItem = recorda.data ? recordaDetailToFeedItem(recorda.data) : undefined;
  const remotePost = remoteItem ? feedItemToFeedPost(remoteItem) : undefined;
  const inaccessible =
    recorda.error instanceof ApiError && [403, 404].includes(recorda.error.status);
  const post = isLocallyDeleted || inaccessible ? undefined : (remotePost ?? snapshot);
  const visiblePost = post ? { ...post, comments: (comments.data ?? []).map(toFeedComment) } : post;
  const authenticatedUser = useCurrentUser();
  const isOwnPost = post?.author.id === authenticatedUser?.user_id;
  const isLiked = remoteItem?.is_liked ?? likedIds.includes(post?.id ?? params.postId);

  const handleLike = () => {
    if (likeMutation.isPending) return;

    const generation = getSessionGeneration();
    const nextLiked = !isLiked;
    const previousCount = remoteItem?.likes_count ?? (post?.likesCount ?? 0) + (isLiked ? 1 : 0);
    setLikeState(params.postId, nextLiked, previousCount + (nextLiked ? 1 : -1));
    likeMutation.mutate(
      { isLiked: nextLiked, recordaId: params.postId },
      {
        onError: () => {
          if (generation === getSessionGeneration())
            setLikeState(params.postId, isLiked, previousCount);
        },
        onSuccess: (state) => {
          if (generation === getSessionGeneration())
            setLikeState(params.postId, state.is_liked, state.likes_count);
        }
      }
    );
  };

  const showsOwnView = Boolean(isOwnPost && remoteItem);
  // As a Feed page, the background runs under the tab bar like the Feed's, instead of the
  // solid band other stacked screens keep there (that band keeps the comment field clear).
  useLayoutEffect(() => {
    if (showsOwnView)
      navigation.setOptions({ contentStyle: { backgroundColor: VIGNETTE_BASE_COLOR } });
  }, [navigation, showsOwnView]);

  useEffect(() => {
    if (!isLocallyDeleted && recorda.data) {
      openFeedItem(recordaDetailToFeedItem(recorda.data));
    }
  }, [isLocallyDeleted, openFeedItem, recorda.data]);

  useEffect(() => {
    if (post) {
      setActivePreview(post.id, post.previewUrl ?? null, {
        waitForMedia: post.mediaType === "VIDEO"
      });
    } else {
      setActivePreview(params.postId, null);
    }
  }, [params.postId, post, setActivePreview]);

  if (!post && recorda.isPending && !isLocallyDeleted) {
    return (
      <SafeAreaView style={styles.empty}>
        <Loading label={t("feed.loading")} />
      </SafeAreaView>
    );
  }

  if (!post && recorda.isError && !isLocallyDeleted && !inaccessible) {
    return (
      <SafeAreaView style={styles.empty}>
        <View style={styles.feedback}>
          <ErrorState message={t("feed.loadError")} />
          <Button
            label={t("feed.retry")}
            onPress={() => void recorda.refetch()}
            variant="secondary"
          />
        </View>
        <Button label={t("publishedRecorda.back")} onPress={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  if (!post) {
    return (
      <SafeAreaView style={styles.empty}>
        <AppText style={styles.text}>{t("publishedRecorda.unavailable")}</AppText>
        <Button label={t("publishedRecorda.back")} onPress={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  // The author's own Recorda opens as in the Feed, and only there it can be shared.
  if (isOwnPost && remoteItem) {
    return (
      <ScreenVisibilityProvider visible={isScreenFocused}>
        <OwnRecordaView
          deleteError={removeRecorda.isError}
          deleteSubmitting={removeRecorda.isPending}
          item={remoteItem}
          onBack={() => navigation.goBack()}
          onDelete={() =>
            removeRecorda.mutate({
              ownerId: authenticatedUser?.user_id,
              recordaId: params.postId
            })
          }
          onOpenProfile={(userId) => navigation.navigate("UserProfile", { userId }, { pop: true })}
          onShare={() =>
            navigation.navigate("ShareCard", {
              artistName: remoteItem.song_artist_name,
              coverUrl: remoteItem.song_cover_url || null,
              description: remoteItem.description,
              mediaUri: resolveApiAssetUrl(remoteItem.media_url),
              mediaType: remoteItem.media_type === "VIDEO" ? "video" : "photo",
              songTitle: remoteItem.song_title
            })
          }
          onToggleLike={async (liked) => {
            const state = await likeMutation.mutateAsync({
              isLiked: liked,
              recordaId: params.postId
            });
            setLikeState(params.postId, state.is_liked, state.likes_count);
          }}
        />
        {reportDialog}
      </ScreenVisibilityProvider>
    );
  }

  // Navigation only reads the post. Playback must remain owned by the shared
  // player when that feature is integrated, with no seek/play on screen mount.
  return (
    <ScreenVisibilityProvider visible={isScreenFocused}>
      <RecordaDetailView
        post={visiblePost ?? post}
        commentsLoading={comments.isPending}
        commentsError={comments.isError}
        commentSubmitError={createComment.isError}
        deleteError={removeRecorda.isError}
        deleteSubmitting={removeRecorda.isPending}
        commentSubmitting={createComment.isPending}
        canDeleteComment={(comment) =>
          !!authenticatedUser && (isOwnPost || comment.userId === authenticatedUser.user_id)
        }
        onDeleteComment={(commentId) => {
          removeComment.reset();
          setCommentToDelete(commentId);
        }}
        commentDeleteError={removeComment.isError}
        onRetryComments={() => void comments.refetch()}
        liked={isLiked}
        likeSubmitting={likeMutation.isPending}
        isOwnPost={isOwnPost}
        onBack={() => navigation.goBack()}
        onLike={handleLike}
        onComment={async (text) => {
          await createComment.mutateAsync(text);
        }}
        onDelete={() => {
          if (!isOwnPost) return;
          removeRecorda.mutate({
            ownerId: authenticatedUser?.user_id,
            recordaId: params.postId
          });
        }}
        onOpenProfile={(userId) => navigation.navigate("UserProfile", { userId }, { pop: true })}
        onReport={() => openReport({ recordaId: post.id, type: "RECORDA" })}
        onShare={
          isOwnPost
            ? () =>
                navigation.navigate("ShareCard", {
                  artistName: post.song.artistName,
                  coverUrl: post.song.coverUrl || remoteItem?.song_cover_url || null,
                  description: post.description,
                  mediaUri: post.mediaUrl,
                  mediaType: post.mediaType === "VIDEO" ? "video" : "photo",
                  songTitle: post.song.title
                })
            : undefined
        }
      />
      <DeleteCommentDialog
        visible={!!commentToDelete}
        submitting={removeComment.isPending}
        error={removeComment.isError}
        onCancel={() => {
          if (!removeComment.isPending) setCommentToDelete(null);
        }}
        onConfirm={() => {
          if (commentToDelete && !removeComment.isPending) {
            removeComment.mutate(commentToDelete, { onSuccess: () => setCommentToDelete(null) });
          }
        }}
      />
      {reportDialog}
    </ScreenVisibilityProvider>
  );
}

type OwnRecordaViewProps = Readonly<{
  deleteError: boolean;
  deleteSubmitting: boolean;
  item: FeedItem;
  onBack: () => void;
  onDelete: () => void;
  onOpenProfile: (userId: string) => void;
  onShare: () => void;
  onToggleLike: (liked: boolean) => Promise<void>;
}>;

/** A single Feed page: same card, comments sheet and delete confirmation as the Feed. */
function OwnRecordaView({
  deleteError,
  deleteSubmitting,
  item,
  onBack,
  onDelete,
  onOpenProfile,
  onShare,
  onToggleLike
}: OwnRecordaViewProps) {
  const { t } = useTranslation();
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <View style={styles.own} testID="own-recorda-view">
      <GlassBackground />
      <SafeAreaView edges={["top"]} style={styles.ownContent}>
        <ScreenHeader
          backLabel={t("publishedRecorda.back")}
          onBack={onBack}
          title={t("publishedRecorda.title")}
        />
        <RecordaCard
          item={item}
          onAuthorPress={() => onOpenProfile(item.author.user_id)}
          onComment={() => setIsCommentsOpen(true)}
          onDelete={() => setIsDeleteOpen(true)}
          onReport={() => undefined}
          onShare={onShare}
          onToggleLike={onToggleLike}
          ownership="own"
        />
      </SafeAreaView>
      {isCommentsOpen ? (
        <CommentsSheet
          authorId={item.author.user_id}
          onClose={() => setIsCommentsOpen(false)}
          onOpenProfile={(userId) => {
            setIsCommentsOpen(false);
            onOpenProfile(userId);
          }}
          recordaId={item.recorda_id}
          visible
        />
      ) : null}
      <DeleteRecordaDialog
        error={deleteError}
        onCancel={() => {
          if (!deleteSubmitting) setIsDeleteOpen(false);
        }}
        onConfirm={() => {
          if (!deleteSubmitting) onDelete();
        }}
        submitting={deleteSubmitting}
        visible={isDeleteOpen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    backgroundColor: colors.neutrals[900],
    justifyContent: "center",
    padding: spacing[6],
    gap: spacing[4]
  },
  feedback: {
    gap: spacing[3]
  },
  own: { backgroundColor: VIGNETTE_BASE_COLOR, flex: 1, overflow: "hidden" },
  ownContent: { flex: 1 },
  text: { color: colors.neutrals[100] }
});
