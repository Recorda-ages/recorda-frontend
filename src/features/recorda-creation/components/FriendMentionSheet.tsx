import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View
} from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useFollowing } from "@/features/friends/hooks/useFollowing";
import type { FriendProfile } from "@/features/friends/types";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAuthImageSource } from "@/services/api";
import { baseColors, colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

import { GlossButton } from "./GlossButton";

const SEARCH_DEBOUNCE_MS = 350;
export const MAX_MENTIONS = 20;

type FriendMentionSheetProps = Readonly<{
  onClose: () => void;
  onConfirm: (mentions: FriendProfile[]) => void;
  open: boolean;
  selected: FriendProfile[];
}>;

/**
 * Picks, among the people the author follows, who to tag in the Recorda. Mount it only while
 * open: each opening starts from `selected`, so closing without confirming discards changes.
 */
export function FriendMentionSheet({
  onClose,
  onConfirm,
  open,
  selected
}: FriendMentionSheetProps) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState(selected);
  // An @ typed out of habit is not part of the username.
  const search = query.trim().replace(/^@+/, "");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const friends = useFollowing(user?.user_id ?? "", debouncedSearch, open);
  const items = useMemo(() => friends.data?.pages.flat() ?? [], [friends.data]);
  const isSettling = search !== debouncedSearch || friends.isPlaceholderData;
  const isFull = selection.length >= MAX_MENTIONS;

  const toggle = (friend: FriendProfile) =>
    setSelection((current) =>
      current.some(({ id }) => id === friend.id)
        ? current.filter(({ id }) => id !== friend.id)
        : current.length >= MAX_MENTIONS
          ? current
          : [...current, friend]
    );

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={open}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modal}
      >
        <Pressable
          accessibilityLabel={t("recordaDetails.back")}
          onPress={onClose}
          style={styles.backdrop}
        />
        <View
          accessibilityLabel={t("recordaDetails.mentions.title")}
          accessibilityViewIsModal
          style={styles.sheet}
          testID="friend-mention-sheet"
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <AppText accessibilityRole="header" style={styles.title}>
              {t("recordaDetails.mentions.title")}
            </AppText>
            <Pressable
              accessibilityLabel={t("recordaDetails.back")}
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
              style={styles.close}
            >
              <Icon color={colors.neutrals[100]} size={22} source="close" />
            </Pressable>
          </View>
          <View style={styles.search}>
            <Icon color={colors.neutrals[300]} size={20} source="magnify" />
            <TextInput
              accessibilityLabel={t("recordaDetails.mentions.search")}
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setQuery}
              placeholder={t("recordaDetails.mentions.search")}
              placeholderTextColor={colors.neutrals[300]}
              returnKeyType="search"
              selectionColor={colors.primary[500]}
              style={styles.input}
              value={query}
            />
            {isSettling && friends.isFetching ? (
              <ActivityIndicator color={colors.primary[500]} size="small" />
            ) : null}
          </View>

          {selection.length > 0 ? (
            <ScrollView
              contentContainerStyle={styles.chips}
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              style={styles.chipsRow}
            >
              {selection.map((friend) => (
                <Pressable
                  accessibilityLabel={t("recordaDetails.mentions.remove", {
                    username: friend.username
                  })}
                  accessibilityRole="button"
                  key={friend.id}
                  onPress={() => toggle(friend)}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <AppText style={styles.chipText}>@{friend.username}</AppText>
                  <Icon color={colors.primary[300]} size={16} source="close" />
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          <FlatList
            contentContainerStyle={styles.list}
            data={items}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.id}
            ListEmptyComponent={
              friends.isPending ? (
                <ActivityIndicator color={colors.primary[500]} style={styles.feedbackSpinner} />
              ) : friends.isError ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void friends.refetch()}
                  style={styles.feedbackButton}
                >
                  <AppText style={styles.feedback}>{t("recordaDetails.mentions.error")}</AppText>
                  <AppText style={styles.retry}>{t("profile.retry")}</AppText>
                </Pressable>
              ) : (
                <AppText style={styles.feedback}>{t("recordaDetails.mentions.empty")}</AppText>
              )
            }
            ListFooterComponent={
              friends.isFetchingNextPage ? (
                <ActivityIndicator color={colors.primary[500]} style={styles.footerSpinner} />
              ) : undefined
            }
            onEndReached={() => {
              if (friends.hasNextPage && !friends.isFetchingNextPage) void friends.fetchNextPage();
            }}
            onEndReachedThreshold={0.4}
            renderItem={({ item }) => {
              const checked = selection.some(({ id }) => id === item.id);
              return (
                <FriendRow
                  checked={checked}
                  disabled={!checked && isFull}
                  friend={item}
                  onPress={() => toggle(item)}
                />
              );
            }}
            style={isSettling ? styles.settling : undefined}
          />

          {isFull ? (
            <AppText accessibilityLiveRegion="polite" style={styles.limit}>
              {t("recordaDetails.mentions.limit", { count: MAX_MENTIONS })}
            </AppText>
          ) : null}
          <GlossButton
            label={
              selection.length
                ? t("recordaDetails.mentions.confirm", { count: selection.length })
                : t("recordaDetails.mentions.confirmNone")
            }
            onPress={() => onConfirm(selection)}
            testID="friend-mention-confirm"
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function FriendRow({
  checked,
  disabled,
  friend,
  onPress
}: Readonly<{ checked: boolean; disabled: boolean; friend: FriendProfile; onPress: () => void }>) {
  const avatar = useAuthImageSource(friend.avatarUrl);

  return (
    <Pressable
      accessibilityLabel={`${friend.displayName}, @${friend.username}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        checked && styles.rowSelected,
        disabled && styles.rowDisabled,
        pressed && styles.pressed
      ]}
    >
      {avatar ? (
        <Image source={avatar} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <Icon color={colors.neutrals[300]} size={22} source="account" />
        </View>
      )}
      <View style={styles.rowCopy}>
        <AppText numberOfLines={1} style={styles.name}>
          {friend.displayName}
        </AppText>
        <AppText numberOfLines={1} style={styles.username}>
          @{friend.username}
        </AppText>
      </View>
      <Icon
        color={checked ? colors.primary[500] : colors.neutrals[400]}
        size={24}
        source={checked ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avatar: { borderRadius: 22, height: 44, width: 44 },
  avatarFallback: {
    alignItems: "center",
    backgroundColor: colors.neutrals[700],
    justifyContent: "center"
  },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: withOpacity(baseColors.black, 0.58) },
  chip: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.14),
    borderColor: withOpacity(colors.primary[500], 0.4),
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: "row",
    gap: 4,
    minHeight: 36,
    paddingLeft: 12,
    paddingRight: 8
  },
  chipText: { color: colors.primary[100], fontFamily: fontFamily.primary.semiBold, fontSize: 13 },
  chips: { alignItems: "center", gap: spacing[2], paddingVertical: spacing[1] },
  chipsRow: { flexGrow: 0, flexShrink: 0, marginBottom: spacing[1], marginTop: spacing[1] },
  close: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  feedback: {
    color: colors.neutrals[300],
    paddingHorizontal: 12,
    paddingTop: 28,
    textAlign: "center"
  },
  feedbackButton: { alignItems: "center", minHeight: 44 },
  feedbackSpinner: { paddingTop: 28 },
  footerSpinner: { paddingVertical: spacing[3] },
  handle: {
    alignSelf: "center",
    backgroundColor: colors.neutrals[500],
    borderRadius: 2,
    height: 4,
    width: 42
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8
  },
  input: {
    color: colors.neutrals[100],
    flex: 1,
    fontFamily: fontFamily.primary.regular,
    fontSize: 15,
    paddingVertical: 0
  },
  limit: { color: colors.neutrals[300], fontSize: 12, paddingBottom: 8, textAlign: "center" },
  list: { flexGrow: 1, paddingVertical: spacing[2] },
  modal: { flex: 1, justifyContent: "flex-end" },
  name: { color: colors.neutrals[100], fontFamily: fontFamily.primary.semiBold, fontSize: 14 },
  pressed: { opacity: 0.7 },
  retry: {
    color: colors.primary[400],
    fontFamily: fontFamily.primary.semiBold,
    paddingTop: 8
  },
  row: {
    alignItems: "center",
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 8
  },
  rowCopy: { flex: 1, minWidth: 0 },
  rowDisabled: { opacity: 0.45 },
  rowSelected: { backgroundColor: withOpacity(colors.primary[500], 0.12) },
  search: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: 8,
    height: 48,
    marginTop: spacing[2],
    paddingHorizontal: 14
  },
  settling: { opacity: 0.6 },
  sheet: {
    backgroundColor: "#101A17",
    borderColor: withOpacity(colors.primary[400], 0.2),
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    height: "78%",
    padding: 16,
    paddingBottom: 28
  },
  title: { color: colors.neutrals[100], fontFamily: fontFamily.primary.bold, fontSize: 20 },
  username: { color: colors.neutrals[300], fontSize: 12, marginTop: 2 }
});
