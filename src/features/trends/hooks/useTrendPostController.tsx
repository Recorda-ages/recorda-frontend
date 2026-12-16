import { type NavigationProp, useNavigation } from "@react-navigation/native";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { CommentsSheet } from "@/features/feed/components/CommentsSheet";
import { DeleteRecordaDialog } from "@/features/feed/components/DeleteRecordaDialog";

import { TrendTemplate } from "../components/TrendTemplate";
import type { TrendResponse } from "../types";
import { openUserProfile } from "../utils/openUserProfile";
import { toTemplateItems } from "../utils/toTemplateItems";
import { useTrendCardExport } from "./useTrendCardExport";
import { useDeleteTrendResponse, useTrendLikeMutation } from "./useTrendMutations";

/** Same width the editor exports at, so a shared post looks like the card shared before posting. */
const EXPORT_WIDTH = 360;

/**
 * Everything a trend post does when tapped (author, trend page, zoom, join, like, comments,
 * share and delete), shared by the Feed and the post's own screen. Render `overlays` once:
 * it also holds the off-screen card that sharing captures.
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
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const cardExport = useTrendCardExport(cardRef);
  const { exportCard } = cardExport;
  const [toShare, setToShare] = useState<TrendResponse | null>(null);

  // The card is drawn for the post being shared, then captured once it is on screen.
  useEffect(() => {
    if (!toShare) return;
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      void exportCard("share").finally(() => {
        if (!cancelled) setToShare(null);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [exportCard, toShare]);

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
      onShare: () => setToShare((current) => current ?? response),
      onToggleLike: async (liked: boolean) => {
        await setLike({ liked, responseId: response.response_id });
      },
      onZoom: () => navigation.navigate("TrendZoom", { responseId: response.response_id }),
      sharing: toShare?.response_id === response.response_id
    }),
    [currentUserId, navigation, openAuthor, resetRemove, setLike, toShare]
  );

  const overlays = (
    <>
      {toShare ? (
        <View
          collapsable={false}
          pointerEvents="none"
          ref={cardRef}
          style={styles.exportCard}
          testID="trend-post-export-card"
        >
          <TrendTemplate
            invite={{ after: t("trendExport.inviteAfter"), before: t("trendExport.inviteBefore") }}
            itemCount={toShare.trend.item_count}
            itemType={toShare.trend.item_type}
            items={toTemplateItems(toShare.items)}
            layout={toShare.layout}
            showNames={toShare.show_names !== false}
            theme={toShare.theme}
            title={toShare.trend.title}
            width={EXPORT_WIDTH}
          />
        </View>
      ) : null}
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

const styles = StyleSheet.create({
  exportCard: {
    left: -10_000,
    position: "absolute",
    top: 0
  }
});
