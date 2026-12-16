import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View
} from "react-native";
import { Icon } from "react-native-paper";

import { AppText } from "@/components/ui";
import { usePopularTracks } from "@/features/music/hooks/usePopularTracks";
import { useTrackSearch } from "@/features/music/hooks/useTrackSearch";
import { colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

import { useRecordaDraft } from "../context/RecordaDraftContext";
import { useSongPreviewPlayback } from "../hooks/useSongPreviewPlayback";
import type { RecordaDraftSong } from "../types";
import { toDraftSong } from "../utils/toDraftSong";
import { GlossButton } from "./GlossButton";

const SEARCH_DEBOUNCE_MS = 350;

type MusicPickerSheetProps = Readonly<{
  onClose: () => void;
  onSelect: (song: RecordaDraftSong) => void;
  open: boolean;
  selectedSong: RecordaDraftSong | null;
}>;

export function MusicPickerSheet({ onClose, onSelect, open, selectedSong }: MusicPickerSheetProps) {
  const { t } = useTranslation();
  const { setSongQuery, songQuery } = useRecordaDraft();
  const [query, setQuery] = useState(songQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(songQuery.trim());
  const [selection, setSelection] = useState<RecordaDraftSong | null>(selectedSong);
  // The picked song plays right away, so it can be heard before it is added.
  useSongPreviewPlayback(selection?.previewUrl ?? null, open, false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const search = useTrackSearch(debouncedQuery);
  const waiting = query.trim() !== debouncedQuery;
  // Before anything is typed, the songs trending now, ready to pick.
  const popular = usePopularTracks(open && !query.trim());
  const showingPopular = !query.trim() && (popular.data?.length ?? 0) > 0;
  const tracks =
    debouncedQuery && !waiting ? (search.data ?? []) : showingPopular ? (popular.data ?? []) : [];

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
          accessibilityLabel={t("recordaMusic.back")}
          onPress={onClose}
          style={styles.backdrop}
        />
        <View accessibilityViewIsModal style={styles.sheet} testID="music-picker-sheet">
          <View style={styles.handle} />
          <View style={styles.header}>
            <AppText style={styles.title}>{t("recordaMusic.header")}</AppText>
            <Pressable
              accessibilityLabel={t("recordaMusic.back")}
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
              accessibilityLabel={t("recordaMusic.search")}
              autoCorrect={false}
              onChangeText={(text) => {
                setQuery(text);
                setSongQuery(text);
              }}
              placeholder={t("recordaMusic.search")}
              placeholderTextColor={colors.neutrals[300]}
              returnKeyType="search"
              style={styles.input}
              value={query}
            />
            {waiting || search.isFetching ? (
              <ActivityIndicator color={colors.primary[500]} size="small" />
            ) : null}
          </View>
          <FlatList
            contentContainerStyle={styles.list}
            data={tracks}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => String(item.id)}
            ListHeaderComponent={
              showingPopular ? (
                <AppText style={styles.sectionLabel} testID="music-picker-popular">
                  {t("recordaMusic.popular")}
                </AppText>
              ) : undefined
            }
            ListEmptyComponent={
              <AppText style={styles.feedback}>
                {search.isError
                  ? t("recordaMusic.searchError")
                  : debouncedQuery
                    ? t("recordaMusic.empty")
                    : t("recordaMusic.hint")}
              </AppText>
            }
            renderItem={({ item }) => {
              const checked = selection?.deezerTrackId === String(item.id);
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked }}
                  onPress={() => setSelection(toDraftSong(item))}
                  style={[styles.track, checked && styles.trackSelected]}
                >
                  {item.cover_url ? (
                    <Image source={item.cover_url} style={styles.cover} />
                  ) : (
                    <View style={[styles.cover, styles.coverFallback]}>
                      <Icon color={colors.neutrals[300]} size={22} source="music-note" />
                    </View>
                  )}
                  <View style={styles.trackCopy}>
                    <AppText numberOfLines={1} style={styles.trackTitle}>
                      {item.title}
                    </AppText>
                    <AppText numberOfLines={1} style={styles.artist}>
                      {item.artist}
                    </AppText>
                  </View>
                  <Icon
                    color={colors.primary[500]}
                    size={22}
                    source={checked ? "radiobox-marked" : "radiobox-blank"}
                  />
                </Pressable>
              );
            }}
          />
          <GlossButton
            disabled={!selection}
            label={t("camera.addMusic")}
            onPress={() => selection && onSelect(selection)}
            testID="music-picker-confirm"
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  artist: { color: colors.neutrals[300], fontSize: 12, marginTop: 2 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: withOpacity("#000000", 0.58) },
  close: { alignItems: "center", height: 40, justifyContent: "center", width: 40 },
  cover: { borderRadius: 8, height: 48, width: 48 },
  coverFallback: {
    alignItems: "center",
    backgroundColor: colors.neutrals[700],
    justifyContent: "center"
  },
  feedback: {
    color: colors.neutrals[300],
    paddingHorizontal: 12,
    paddingTop: 28,
    textAlign: "center"
  },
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
  list: { flexGrow: 1, paddingVertical: spacing[2] },
  modal: { flex: 1, justifyContent: "flex-end" },
  search: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: 8,
    height: 48,
    paddingHorizontal: 14
  },
  sectionLabel: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 11,
    letterSpacing: 1.6,
    paddingBottom: spacing[2],
    paddingHorizontal: spacing[1],
    textTransform: "uppercase"
  },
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
  track: {
    alignItems: "center",
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 8
  },
  trackCopy: { flex: 1, minWidth: 0 },
  trackSelected: { backgroundColor: withOpacity(colors.primary[500], 0.12) },
  trackTitle: { color: colors.neutrals[100], fontFamily: fontFamily.primary.semiBold, fontSize: 14 }
});
