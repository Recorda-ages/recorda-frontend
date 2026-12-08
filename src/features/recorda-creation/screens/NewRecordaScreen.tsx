import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Image } from "expo-image";
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, useToast } from "@/components/ui";
import type { FriendProfile } from "@/features/friends/types";
import { ThemeChip, useTodayTheme } from "@/features/daily-theme";
import { usePublishRecorda } from "@/features/recorda-publish";
import { saveCardToGallery } from "@/features/share/services/cardExport";
import { useAppForeground } from "@/hooks/useAppForeground";
import { useScreenFocused } from "@/hooks/useScreenFocused";
import { baseColors, colors, fontFamily, withOpacity } from "@/theme";

import { CapturedMedia } from "../components/CapturedMedia";
import { FriendMentionSheet } from "../components/FriendMentionSheet";
import { GlossButton } from "../components/GlossButton";
import { MusicPickerSheet } from "../components/MusicPickerSheet";
import { FilteredImage, PhotoFilterCarousel } from "../components/PhotoFilterCarousel";
import { SongSoundToggle } from "../components/SongSoundToggle";
import { useRecordaDraft } from "../context/RecordaDraftContext";
import { useFilterPreviews } from "../hooks/useFilterPreviews";
import { useSongPreviewPlayback } from "../hooks/useSongPreviewPlayback";
import { applyPhotoFilter, photoFilter, type PhotoFilterId } from "../utils/photoFilters";
import { toPublishRecordaDraft } from "../utils/toPublishRecordaDraft";

const DESCRIPTION_MAX_LENGTH = 2200;
const MENTIONS_SHOWN = 2;

/**
 * Review before publishing, laid out like a record sleeve: the media with the song's vinyl,
 * then a numbered tracklist of what the Recorda carries (media, song, memory, tagged friends).
 */
export function NewRecordaScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const draft = useRecordaDraft();
  const publishFlow = usePublishRecorda();
  // Today's theme is checked by default; unchecking it posts the Recorda without a theme.
  const { data: todayTheme } = useTodayTheme();
  const themeId = todayTheme && !draft.isThemeDeselected ? todayTheme.theme_id : null;
  const { showToast } = useToast();
  const isFocused = useScreenFocused(navigation);
  const isForeground = useAppForeground();
  const [sheet, setSheet] = useState<"music" | "mentions" | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const handledSuccessRef = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const memoryYRef = useRef(0);
  const { hasPreview } = useSongPreviewPlayback(
    draft.song?.previewUrl ?? null,
    isFocused && sheet === null,
    draft.isSongMuted
  );
  // Filters apply to photos only. The choice belongs to the photo it was made on: a new
  // shot starts from the original.
  const photoUri = draft.media?.type === "photo" ? draft.media.uri : null;
  const [filterChoice, setFilterChoice] = useState<{ id: PhotoFilterId; uri: string } | null>(null);
  const filter = photoFilter(
    filterChoice && filterChoice.uri === photoUri ? filterChoice.id : "original"
  );
  const previews = useFilterPreviews(photoUri, filter.id);
  const filteredPreview = filter.matrix ? previews[filter.id] : undefined;
  const filteredUri = useRef<{ key: string; uri: string } | null>(null);
  const mentions = draft.mentions ?? [];
  const isPublishing = publishFlow.status === "uploading" || publishFlow.status === "creating";
  const canPublish = Boolean(draft.media && draft.song) && !isPublishing;

  useEffect(() => {
    if (publishFlow.status !== "success" || handledSuccessRef.current) return;
    handledSuccessRef.current = true;
    draft.reset();
    // Closes the creation flow on the Feed tab root; publishing refreshes the feeds.
    navigation.navigate(
      "Main",
      { screen: "FeedTab", params: { screen: "Feed", pop: true } },
      { pop: true }
    );
  }, [draft, navigation, publishFlow.status]);

  /** The media as it goes out: a filtered photo is drawn into a new file, once per filter. */
  async function outgoingMedia() {
    if (!draft.media || draft.media.type !== "photo" || !filter.matrix) return draft.media;
    const key = `${draft.media.uri}|${filter.id}`;
    if (filteredUri.current?.key !== key) {
      filteredUri.current = { key, uri: await applyPhotoFilter(draft.media.uri, filter.matrix) };
    }
    return { ...draft.media, uri: filteredUri.current.uri };
  }

  async function handlePublish() {
    let media;
    try {
      media = await outgoingMedia();
    } catch (error) {
      console.error("erro ao aplicar o filtro:", error);
      showToast(t("newRecorda.filterError"));
      return;
    }
    const publishDraft = toPublishRecordaDraft({ ...draft, media, themeId });
    if (!publishDraft) return;

    if (publishFlow.status === "error") await publishFlow.retry(publishDraft);
    else await publishFlow.publish(publishDraft);
  }

  async function handleSave() {
    if (!draft.media || isSaving) return;
    setIsSaving(true);
    try {
      const media = (await outgoingMedia()) ?? draft.media;
      const result = await saveCardToGallery(media.uri, media.type);
      if (result === "saved") {
        showToast(t("newRecorda.saved"));
      } else {
        // Once denied, asking again does nothing: point to the settings.
        Alert.alert(t("newRecorda.savePermissionTitle"), t("newRecorda.savePermissionMessage"), [
          { style: "cancel", text: t("camera.permissionCancel") },
          {
            onPress: () => void Linking.openSettings().catch(() => undefined),
            text: t("camera.openSettings")
          }
        ]);
      }
    } catch (error) {
      console.error("erro ao salvar a mídia:", error);
      Alert.alert(t("newRecorda.saveErrorTitle"), t("newRecorda.saveErrorMessage"));
    } finally {
      setIsSaving(false);
    }
  }

  /** The keyboard would cover the memory field: once it is up, scroll the field into view. */
  function revealMemory() {
    const scroll = () =>
      scrollRef.current?.scrollTo({ animated: true, y: Math.max(0, memoryYRef.current - 12) });
    if (Keyboard.isVisible()) {
      scroll();
      return;
    }
    const subscription = Keyboard.addListener("keyboardDidShow", () => {
      subscription.remove();
      scroll();
    });
  }

  const mediaLabel = draft.media?.type === "video" ? t("newRecorda.video") : t("newRecorda.photo");

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID="new-recorda-screen">
      <View style={styles.nav}>
        <Pressable
          accessibilityLabel={t("recordaDetails.back")}
          accessibilityRole="button"
          disabled={isPublishing}
          hitSlop={4}
          onPress={() => navigation.goBack()}
          style={styles.navButton}
          testID="new-recorda-back"
        >
          <Icon color={colors.neutrals[100]} size={28} source="chevron-left" />
        </Pressable>
        <AppText accessibilityRole="header" style={styles.navTitle}>
          {t("camera.title")}
        </AppText>
        <View style={styles.navButton}>
          {hasPreview ? (
            <SongSoundToggle muted={draft.isSongMuted} onToggle={draft.toggleSongMuted} />
          ) : null}
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.body}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          ref={scrollRef}
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.sleeve}>
            {draft.song?.coverUrl ? (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={styles.vinyl}
              >
                <View style={[styles.groove, styles.groove1]} />
                <View style={[styles.groove, styles.groove2]} />
                <View style={[styles.groove, styles.groove3]} />
                <Image source={draft.song.coverUrl} style={styles.label} />
              </View>
            ) : null}
            <View style={styles.cover}>
              {draft.media ? (
                <CapturedMedia
                  active={isFocused && isForeground}
                  muted={hasPreview}
                  shot={draft.media}
                />
              ) : null}
              {filteredPreview ? (
                <FilteredImage
                  style={StyleSheet.absoluteFill}
                  testID="new-recorda-filtered-photo"
                  uri={filteredPreview}
                />
              ) : null}
            </View>
          </View>

          {photoUri ? (
            <PhotoFilterCarousel
              disabled={isPublishing}
              onChange={(id) => setFilterChoice({ id, uri: photoUri })}
              photoUri={photoUri}
              previews={previews}
              selected={filter.id}
            />
          ) : null}

          <TrackRow
            accessibilityLabel={`${t("newRecorda.media")}: ${mediaLabel}. ${t("newRecorda.change")}`}
            done={Boolean(draft.media)}
            index="01"
            label={t("newRecorda.media")}
            onPress={isPublishing ? undefined : () => navigation.goBack()}
            subtitle={`${mediaLabel} · ${t("newRecorda.change")}`}
            testID="new-recorda-media-row"
          />
          <TrackRow
            done={Boolean(draft.song)}
            index="02"
            label={t("newRecorda.music")}
            onPress={isPublishing ? undefined : () => setSheet("music")}
            subtitle={
              draft.song ? `${draft.song.title} · ${draft.song.artistName}` : t("camera.addMusic")
            }
            testID="new-recorda-music-row"
          />

          <View
            onLayout={(event) => {
              memoryYRef.current = event.nativeEvent.layout.y;
            }}
            style={styles.memory}
          >
            <View style={styles.memoryHead}>
              <AppText style={[styles.index, styles.indexActive]}>03</AppText>
              <AppText style={styles.rowLabel}>{t("newRecorda.memory")}</AppText>
            </View>
            <TextInput
              accessibilityLabel={t("newRecorda.memory")}
              cursorColor={colors.primary[500]}
              editable={!isPublishing}
              maxLength={DESCRIPTION_MAX_LENGTH}
              multiline
              onChangeText={draft.setDescription}
              onFocus={revealMemory}
              placeholder={t("newRecorda.memoryPlaceholder")}
              placeholderTextColor={colors.neutrals[400]}
              selectionColor={colors.primary[500]}
              style={styles.memoryInput}
              testID="new-recorda-description"
              value={draft.description}
            />
          </View>

          <TrackRow
            done={mentions.length > 0}
            index="04"
            label={t("newRecorda.mentions")}
            onPress={isPublishing ? undefined : () => setSheet("mentions")}
            subtitle={formatMentions(mentions, t)}
            testID="new-recorda-mentions-row"
            trailing={
              <View style={styles.mentionsAction}>
                <Icon color={colors.primary[400]} size={22} source="account-plus-outline" />
              </View>
            }
          />

          {todayTheme ? (
            <View style={styles.themeRow}>
              <ThemeChip
                onToggle={isPublishing ? undefined : draft.toggleThemeDeselected}
                selected={!draft.isThemeDeselected}
                testID="new-recorda-theme-chip"
                title={todayTheme.title}
              />
            </View>
          ) : null}
        </ScrollView>

        {publishFlow.error ? (
          <AppText accessibilityLiveRegion="polite" style={styles.publishError}>
            {t(`recordaDetails.publishError.${publishFlow.error.step}`)}
          </AppText>
        ) : null}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <Pressable
            accessibilityLabel={t("newRecorda.save")}
            accessibilityRole="button"
            accessibilityState={{ busy: isSaving, disabled: !draft.media || isSaving }}
            disabled={!draft.media || isSaving}
            onPress={() => void handleSave()}
            style={({ pressed }) => [styles.save, pressed && styles.pressed]}
            testID="new-recorda-save"
          >
            {isSaving ? (
              <ActivityIndicator color={colors.neutrals[100]} size="small" />
            ) : (
              <Icon color={colors.neutrals[100]} size={20} source="download-outline" />
            )}
            <AppText style={styles.saveLabel}>{t("newRecorda.save")}</AppText>
          </Pressable>
          <GlossButton
            busy={isPublishing}
            disabled={!canPublish}
            height={48}
            label={
              publishFlow.status === "uploading"
                ? t("recordaDetails.publishUploading")
                : publishFlow.status === "creating"
                  ? t("recordaDetails.publishCreating")
                  : publishFlow.status === "error"
                    ? t("recordaDetails.publishRetry")
                    : t("newRecorda.publish")
            }
            onPress={() => void handlePublish()}
            style={styles.publish}
            testID="new-recorda-publish"
          />
        </View>
      </KeyboardAvoidingView>

      {sheet === "music" ? (
        <MusicPickerSheet
          onClose={() => setSheet(null)}
          onSelect={(song) => {
            draft.setSong(song);
            setSheet(null);
          }}
          open
          selectedSong={draft.song}
        />
      ) : null}
      {sheet === "mentions" ? (
        <FriendMentionSheet
          onClose={() => setSheet(null)}
          onConfirm={(selected) => {
            draft.setMentions(selected);
            setSheet(null);
          }}
          open
          selected={mentions}
        />
      ) : null}
    </View>
  );
}

function formatMentions(
  mentions: readonly FriendProfile[],
  t: ReturnType<typeof useTranslation>["t"]
) {
  if (!mentions.length) return t("newRecorda.mentionsNone");
  const shown = mentions
    .slice(0, MENTIONS_SHOWN)
    .map(({ username }) => `@${username}`)
    .join(", ");
  const rest = mentions.length - MENTIONS_SHOWN;
  return rest > 0 ? t("newRecorda.mentionsMore", { names: shown, count: rest }) : shown;
}

type TrackRowProps = Readonly<{
  accessibilityLabel?: string;
  done: boolean;
  index: string;
  label: string;
  onPress?: () => void;
  subtitle: string;
  testID?: string;
  trailing?: ReactNode;
}>;

function TrackRow({
  accessibilityLabel,
  done,
  index,
  label,
  onPress,
  subtitle,
  testID,
  trailing
}: TrackRowProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? `${label}: ${subtitle}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      testID={testID}
    >
      <AppText style={styles.index}>{index}</AppText>
      <View style={styles.rowCopy}>
        <AppText style={styles.rowLabel}>{label}</AppText>
        <AppText numberOfLines={1} style={styles.rowSubtitle}>
          {subtitle}
        </AppText>
      </View>
      {trailing ?? (done ? <Icon color={colors.primary[500]} size={20} source="check" /> : null)}
    </Pressable>
  );
}

const SLEEVE_HEIGHT = 222;
const VINYL_SIZE = 185;

const styles = StyleSheet.create({
  themeRow: {
    paddingHorizontal: 4,
    paddingTop: 16
  },
  body: { flex: 1 },
  cover: {
    backgroundColor: colors.neutrals[900],
    borderRadius: 9,
    elevation: 8,
    height: "100%",
    overflow: "hidden",
    shadowColor: baseColors.black,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 12,
    width: "68%"
  },
  footer: {
    borderTopColor: withOpacity(baseColors.white, 0.05),
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12
  },
  groove: {
    borderColor: withOpacity(baseColors.white, 0.07),
    borderRadius: VINYL_SIZE,
    borderWidth: 1,
    position: "absolute"
  },
  groove1: { height: 160, width: 160 },
  groove2: { height: 132, width: 132 },
  groove3: { height: 104, width: 104 },
  index: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.display.boldItalic,
    fontSize: 20,
    width: 28
  },
  indexActive: { color: colors.primary[500] },
  label: { borderRadius: 35, height: 70, width: 70 },
  memory: { paddingBottom: 18 },
  memoryHead: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 52 },
  memoryInput: {
    backgroundColor: "#171D1B",
    borderColor: withOpacity(colors.primary[500], 0.4),
    borderRadius: 12,
    borderWidth: 1,
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    minHeight: 90,
    padding: 12,
    textAlignVertical: "top"
  },
  mentionsAction: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44
  },
  nav: {
    alignItems: "center",
    flexDirection: "row",
    height: 56,
    justifyContent: "space-between",
    paddingHorizontal: 10
  },
  navButton: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  navTitle: { color: colors.neutrals[100], fontFamily: fontFamily.primary.bold, fontSize: 17 },
  pressed: { transform: [{ scale: 0.96 }] },
  publish: { flex: 1 },
  publishError: {
    color: colors.error[200],
    fontSize: 12,
    paddingBottom: 6,
    paddingHorizontal: 20,
    textAlign: "center"
  },
  row: {
    alignItems: "center",
    borderBottomColor: withOpacity(baseColors.white, 0.07),
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 60,
    paddingVertical: 10
  },
  rowCopy: { flex: 1, minWidth: 0 },
  rowLabel: { color: colors.neutrals[100], fontFamily: fontFamily.primary.semiBold, fontSize: 14 },
  rowPressed: { opacity: 0.7 },
  rowSubtitle: { color: colors.neutrals[300], fontSize: 12, marginTop: 3 },
  save: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    borderRadius: 14,
    flexDirection: "row",
    gap: 6,
    height: 48,
    justifyContent: "center",
    paddingHorizontal: 16
  },
  saveLabel: { color: colors.neutrals[100], fontFamily: fontFamily.primary.semiBold, fontSize: 14 },
  screen: { backgroundColor: baseColors.black, flex: 1 },
  scroll: { paddingBottom: 20, paddingHorizontal: 20, paddingTop: 14 },
  sleeve: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    height: SLEEVE_HEIGHT,
    marginBottom: 18,
    maxWidth: 340,
    width: "100%"
  },
  vinyl: {
    alignItems: "center",
    backgroundColor: "#121212",
    borderColor: withOpacity(baseColors.white, 0.12),
    borderRadius: VINYL_SIZE / 2,
    borderWidth: 1,
    height: VINYL_SIZE,
    justifyContent: "center",
    position: "absolute",
    right: 0,
    top: 18,
    width: VINYL_SIZE
  }
});
