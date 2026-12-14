import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View
} from "react-native";
import { Image } from "expo-image";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { DeleteCommentDialog } from "@/features/recorda-view/components/DeleteCommentDialog";
import { useAuthImageSource } from "@/services/api";
import { baseColors, colors, fontFamily, withOpacity } from "@/theme";

import { type CommentsSource, useRecordaComments } from "../hooks/useRecordaComments";
import type { FeedComment } from "../types";
import { toFeedComment } from "../utils/toFeedComment";

const AVATAR_SIZE = 32;

/** The commenter's photo, or a neutral person icon. The author name beside it carries the label. */
function CommentAvatar({ url }: Readonly<{ url?: string | null }>) {
  const source = useAuthImageSource(url ?? null);
  return (
    <View style={styles.avatar}>
      {source ? (
        <Image source={source} style={StyleSheet.absoluteFill} />
      ) : (
        <Icon color={colors.neutrals[400]} size={18} source="account" />
      )}
    </View>
  );
}

const COMMENT_MAX_LENGTH = 500;
/** The sheet covers the screen from this fraction of its height down. */
const SHEET_TOP = 0.24;
/** A drag past this distance (or a fast flick) closes the sheet. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 1.1;

type CommentsSheetProps = Readonly<{
  /** The Recorda's author, who may delete any comment on it. */
  authorId: string;
  onClose: () => void;
  onOpenProfile: (userId: string) => void;
  recordaId: string;
  /** Defaults to a Recorda; "trend" reads the comments of a trend response (`recordaId`). */
  source?: CommentsSource;
  visible: boolean;
}>;

/**
 * A Recorda's comments over the Feed, as a sheet that slides up from the bottom. Mounted on
 * opening, so each opening starts with an empty draft.
 */
export function CommentsSheet({
  authorId,
  onClose,
  onOpenProfile,
  recordaId,
  source = "recorda",
  visible
}: CommentsSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const currentUser = useCurrentUser();
  const { comments, createComment, removeComment } = useRecordaComments(recordaId, visible, source);
  const [draft, setDraft] = useState("");
  const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
  const [dragY] = useState(() => new Animated.Value(0));
  const listRef = useRef<FlatList<FeedComment>>(null);
  const keyboardHeight = useKeyboardHeight();

  const items = useMemo(() => (comments.data ?? []).map(toFeedComment), [comments.data]);
  const canDelete = (comment: FeedComment) =>
    !!currentUser && (currentUser.user_id === authorId || comment.userId === currentUser.user_id);
  const trimmed = draft.trim();
  const canSend = trimmed.length > 0 && !createComment.isPending;

  const panHandlers = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_event, gesture) => dragY.setValue(Math.max(gesture.dy, 0)),
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy > CLOSE_DISTANCE || gesture.vy > CLOSE_VELOCITY) {
            onClose();
            return;
          }
          Animated.spring(dragY, { bounciness: 0, toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () =>
          Animated.spring(dragY, { bounciness: 0, toValue: 0, useNativeDriver: true }).start()
      }).panHandlers,
    [dragY, onClose]
  );

  const send = async () => {
    if (!canSend) return;
    try {
      await createComment.mutateAsync(trimmed);
      setDraft("");
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    } catch {
      // The error is shown under the list; the draft stays for another try.
    }
  };

  const renderBody = () => {
    if (comments.isPending) {
      return (
        <View style={styles.state}>
          <ActivityIndicator color={colors.primary[500]} />
        </View>
      );
    }
    if (comments.isError) {
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => void comments.refetch()}
          style={styles.state}
        >
          <AppText style={styles.stateText}>{t("publishedRecorda.commentsLoadError")}</AppText>
        </Pressable>
      );
    }
    if (items.length === 0) {
      return (
        <View style={styles.state}>
          <AppText style={styles.emptyTitle}>{t("feed.commentsSheet.emptyTitle")}</AppText>
          <AppText style={styles.stateText}>{t("feed.commentsSheet.emptyMessage")}</AppText>
        </View>
      );
    }
    return (
      <FlatList
        contentContainerStyle={styles.listContent}
        data={items}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ref={listRef}
        renderItem={({ item }) => (
          <View style={styles.comment} testID={`comments-sheet-item-${item.id}`}>
            <Pressable
              accessibilityElementsHidden
              disabled={!item.userId}
              hitSlop={4}
              importantForAccessibility="no-hide-descendants"
              onPress={() => item.userId && onOpenProfile(item.userId)}
              testID={`comments-sheet-avatar-${item.id}`}
            >
              <CommentAvatar url={item.avatarUrl} />
            </Pressable>
            <View style={styles.commentCopy}>
              <Pressable
                accessibilityLabel={t("profile.openA11y", { username: item.username })}
                accessibilityRole="button"
                disabled={!item.userId}
                hitSlop={4}
                onPress={() => item.userId && onOpenProfile(item.userId)}
                style={styles.commentAuthorButton}
              >
                <AppText style={styles.commentAuthor}>@{item.username}</AppText>
              </Pressable>
              <AppText style={styles.commentText}>{item.text}</AppText>
            </View>
            {canDelete(item) ? (
              <Pressable
                accessibilityLabel={t("recordaView.deleteComment")}
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => {
                  removeComment.reset();
                  setCommentToDelete(item.id);
                }}
                style={styles.deleteButton}
              >
                <Icon color={colors.neutrals[400]} size={18} source="trash-can-outline" />
              </Pressable>
            ) : null}
          </View>
        )}
        style={styles.list}
      />
    );
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <Pressable
        accessibilityLabel={t("publishedRecorda.closeComment")}
        onPress={onClose}
        style={styles.backdrop}
        testID="comments-sheet-backdrop"
      />
      {/* Sits on the keyboard: the sheet ends where it starts, and shrinks to stay below the
          status bar. A KeyboardAvoidingView measured its frame mid-slide inside the Modal
          and left a gap over the keyboard. */}
      <View
        pointerEvents="box-none"
        style={[styles.avoider, { paddingBottom: keyboardHeight }]}
        testID="comments-sheet-keyboard-area"
      >
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              height: Math.min(
                windowHeight * (1 - SHEET_TOP),
                windowHeight - insets.top - keyboardHeight
              ),
              transform: [{ translateY: dragY }]
            }
          ]}
          testID="comments-sheet"
        >
          <View {...panHandlers}>
            <View style={styles.grabber} />
            <View style={styles.head}>
              <View style={styles.headSide} />
              <AppText accessibilityRole="header" style={styles.title}>
                {t("publishedRecorda.comments")}
              </AppText>
              <Pressable
                accessibilityLabel={t("publishedRecorda.closeComment")}
                accessibilityRole="button"
                onPress={onClose}
                style={styles.headSide}
                testID="comments-sheet-close"
              >
                <Icon color={colors.neutrals[100]} size={20} source="close" />
              </Pressable>
            </View>
          </View>

          <View style={styles.body}>{renderBody()}</View>

          {createComment.isError ? (
            <AppText style={styles.submitError}>{t("publishedRecorda.commentSubmitError")}</AppText>
          ) : null}
          <View
            style={[
              styles.composer,
              { paddingBottom: keyboardHeight > 0 ? 12 : Math.max(insets.bottom, 24) }
            ]}
          >
            <TextInput
              accessibilityLabel={t("publishedRecorda.writeComment")}
              maxLength={COMMENT_MAX_LENGTH}
              multiline
              onChangeText={setDraft}
              placeholder={t("publishedRecorda.writeComment")}
              placeholderTextColor={colors.neutrals[400]}
              style={styles.input}
              testID="comments-sheet-input"
              value={draft}
            />
            <Pressable
              accessibilityLabel={t("publishedRecorda.send")}
              accessibilityRole="button"
              accessibilityState={{ busy: createComment.isPending, disabled: !canSend }}
              disabled={!canSend}
              hitSlop={8}
              onPress={() => void send()}
              style={styles.send}
              testID="comments-sheet-send"
            >
              {createComment.isPending ? (
                <ActivityIndicator color={colors.primary[500]} size="small" />
              ) : (
                <AppText style={[styles.sendLabel, !canSend && styles.sendLabelDisabled]}>
                  {t("feed.commentsSheet.send")}
                </AppText>
              )}
            </Pressable>
          </View>
        </Animated.View>
      </View>

      <DeleteCommentDialog
        error={removeComment.isError}
        onCancel={() => {
          if (!removeComment.isPending) setCommentToDelete(null);
        }}
        onConfirm={() => {
          if (commentToDelete && !removeComment.isPending) {
            removeComment.mutate(commentToDelete, { onSuccess: () => setCommentToDelete(null) });
          }
        }}
        submitting={removeComment.isPending}
        visible={commentToDelete !== null}
      />
    </Modal>
  );
}

const SHEET_BACKGROUND = "#1B1D1D";

const styles = StyleSheet.create({
  avoider: {
    bottom: 0,
    justifyContent: "flex-end",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  backdrop: {
    backgroundColor: withOpacity(baseColors.black, 0.45),
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    borderRadius: AVATAR_SIZE / 2,
    height: AVATAR_SIZE,
    justifyContent: "center",
    overflow: "hidden",
    width: AVATAR_SIZE
  },
  body: {
    flex: 1,
    minHeight: 0
  },
  comment: {
    alignItems: "flex-start",
    borderBottomColor: withOpacity(baseColors.white, 0.07),
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16
  },
  commentAuthor: {
    color: "#A8C3B4",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  commentAuthorButton: {
    alignSelf: "flex-start"
  },
  commentCopy: {
    flex: 1,
    gap: 5
  },
  commentText: {
    color: colors.neutrals[100],
    fontSize: 14,
    lineHeight: 21
  },
  composer: {
    alignItems: "center",
    borderTopColor: withOpacity(baseColors.white, 0.07),
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12
  },
  deleteButton: {
    paddingTop: 2
  },
  emptyTitle: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 15,
    textAlign: "center"
  },
  grabber: {
    alignSelf: "center",
    backgroundColor: withOpacity(baseColors.white, 0.22),
    borderRadius: 3,
    height: 5,
    marginTop: 8,
    width: 36
  },
  head: {
    alignItems: "center",
    borderBottomColor: withOpacity(baseColors.white, 0.05),
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  headSide: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44
  },
  input: {
    backgroundColor: withOpacity(baseColors.white, 0.05),
    borderColor: withOpacity(baseColors.white, 0.08),
    borderRadius: 22,
    borderWidth: 1,
    color: colors.neutrals[100],
    flex: 1,
    fontFamily: fontFamily.primary.regular,
    fontSize: 15,
    maxHeight: 110,
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 13
  },
  list: {
    flex: 1
  },
  listContent: {
    paddingHorizontal: 20,
    paddingVertical: 8
  },
  send: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    minWidth: 56
  },
  sendLabel: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 15
  },
  sendLabelDisabled: {
    opacity: 0.45
  },
  sheet: {
    backgroundColor: SHEET_BACKGROUND,
    borderColor: withOpacity(baseColors.white, 0.086),
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: baseColors.black,
    shadowOffset: { height: -16, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 30
  },
  state: {
    alignItems: "center",
    flex: 1,
    gap: 6,
    justifyContent: "center",
    paddingHorizontal: 32
  },
  stateText: {
    color: colors.neutrals[300],
    fontSize: 13,
    textAlign: "center"
  },
  submitError: {
    color: colors.error[200],
    fontSize: 12,
    paddingHorizontal: 20,
    paddingVertical: 6
  },
  title: {
    color: colors.neutrals[100],
    flex: 1,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 15,
    textAlign: "center"
  }
});

/** Height of the iOS keyboard while it is up, 0 otherwise (Android resizes the window itself). */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const show = Keyboard.addListener("keyboardWillShow", (event) =>
      setHeight(event.endCoordinates.height)
    );
    const hide = Keyboard.addListener("keyboardWillHide", () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
