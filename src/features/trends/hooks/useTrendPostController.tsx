import { type NavigationProp, useNavigation } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { CommentsSheet } from "@/features/feed/components/CommentsSheet";
import { DeleteRecordaDialog } from "@/features/feed/components/DeleteRecordaDialog";

import type { TrendResponse } from "../types";
import { openUserProfile } from "../utils/openUserProfile";
import { useDeleteTrendResponse, useTrendLikeMutation } from "./useTrendMutations";

/**
 * Everything a trend post does when tapped (author, trend page, zoom, join, like, comments
 * and delete), shared by the Feed and the post's own screen. Render `overlays` once.
 */
export function useTrendPostController(options?: {
  /** Runs after the post is deleted, e.g. to leave the post's own screen. */
  onDeleted?: (responseId: string) => void;
}) {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const currentUserId = useCurrentUser()?.user_id;
  const [commentsFor, setCommentsFor] = useState<TrendResponse | null>(null);
  const [toDelete, setToDelete] = useState<TrendResponse | null>(null);
  const { mutateAsync: setLike } = useTrendLikeMutation();
  const onDeleted = options?.onDeleted;
  const remove = useDeleteTrendResponse(() => {
    const id = toDelete?.response_id;
    setToDelete(null);
    if (id) onDeleted?.(id);
  });
  const { reset: resetRemove } = remove;

  const openAuthor = useCallback(
    (userId: string) => openUserProfile(navigation, userId, currentUserId),
    [currentUserId, navigation]
  );

  const handlersFor = useCallback(
    (response: TrendResponse) => ({
      isOwn: Boolean(currentUserId) && response.author.user_id === currentUserId,
      onAuthorPress: () => openAuthor(response.author.user_id),
      onComment: () => setCommentsFor(response),
      onDelete: () => {
        resetRemove();
        setToDelete(response);
      },
      onJoin: () =>
        navigation.navigate("TrendBuild", {
          layout: response.layout,
          theme: response.theme,
          trendId: response.trend.trend_id,
          viaResponseId: response.response_id,
          viaUsername: response.author.username
        }),
      onOpenTrend: () => navigation.navigate("TrendPage", { trendId: response.trend.trend_id }),
      onToggleLike: async (liked: boolean) => {
        await setLike({ liked, responseId: response.response_id });
      },
      onZoom: () => navigation.navigate("TrendZoom", { responseId: response.response_id })
    }),
    [currentUserId, navigation, openAuthor, resetRemove, setLike]
  );

  const overlays = (
    <>
      {commentsFor ? (
        <CommentsSheet
          authorId={commentsFor.author.user_id}
          onClose={() => setCommentsFor(null)}
          onOpenProfile={(userId) => {
            setCommentsFor(null);
            openAuthor(userId);
          }}
          recordaId={commentsFor.response_id}
          source="trend"
          visible
        />
      ) : null}
      <DeleteRecordaDialog
        copy={{
          error: t("trends.deleteError"),
          message: t("trends.deleteMessage"),
          title: t("trends.deleteTitle")
        }}
        error={remove.isError}
        onCancel={() => {
          if (!remove.isPending) setToDelete(null);
        }}
        onConfirm={() => {
          if (toDelete && !remove.isPending) remove.mutate(toDelete.response_id);
        }}
        submitting={remove.isPending}
        visible={toDelete !== null}
      />
    </>
  );

  return { handlersFor, overlays };
}
