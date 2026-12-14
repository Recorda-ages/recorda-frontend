import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, Button } from "@/components/ui";
import { colors, fontFamily, spacing, withOpacity } from "@/theme";

import {
  ProfileChip,
  type ProfileHeaderFavoriteSong,
  type ProfileHeaderMusicItem
} from "./ProfileHeader";

type MusicTastesSheetProps = Readonly<{
  artists: readonly ProfileHeaderMusicItem[];
  favoriteSong?: ProfileHeaderFavoriteSong | null;
  genres: readonly ProfileHeaderMusicItem[];
  onClose: () => void;
  /** Own profile only: opens the music preferences to change the song, artists and genres. */
  onEdit?: () => void;
  /** Own profile only: opens the music preferences straight on the favorite song. */
  onEditSong?: () => void;
  visible: boolean;
}>;

/**
 * Every favorite artist and genre of a profile. The header shows only the first of each;
 * tapping one of those chips opens this sheet with the rest. On your own profile it also
 * shows the favorite song with a shortcut to change it.
 */
export function MusicTastesSheet({
  artists,
  favoriteSong,
  genres,
  onClose,
  onEdit,
  onEditSong,
  visible
}: MusicTastesSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.modal}>
        <Pressable
          accessibilityLabel={t("profile.musicTastes.close")}
          onPress={onClose}
          style={styles.backdrop}
          testID="music-tastes-backdrop"
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing[4] }]}
          testID="music-tastes-sheet"
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <AppText accessibilityRole="header" style={styles.title}>
              {t("profile.musicTastes.title")}
            </AppText>
            <Pressable
              accessibilityLabel={t("profile.musicTastes.close")}
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
              style={styles.close}
            >
              <Icon color={colors.neutrals[100]} size={22} source="close" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            {onEditSong ? (
              <TasteSection title={t("profile.musicTastes.song")}>
                {favoriteSong ? (
                  <ProfileChip
                    accessibilityLabel={t("profile.favoriteSongA11y", {
                      artist: favoriteSong.artistName,
                      title: favoriteSong.title
                    })}
                    compact
                    fallbackIcon="music-note"
                    imageUrl={favoriteSong.coverUrl || null}
                    label={`${favoriteSong.title} · ${favoriteSong.artistName}`}
                    testID="music-tastes-song"
                    vinyl={false}
                  />
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={onEditSong}
                  style={styles.changeSong}
                  testID="music-tastes-change-song"
                >
                  <Icon color={colors.primary[400]} size={16} source="swap-horizontal" />
                  <AppText style={styles.changeSongLabel}>
                    {favoriteSong
                      ? t("profile.musicTastes.changeSong")
                      : t("profile.musicTastes.addSong")}
                  </AppText>
                </Pressable>
              </TasteSection>
            ) : null}
            {artists.length > 0 ? (
              <TasteSection title={t("profile.musicTastes.artists")}>
                {artists.map((artist) => (
                  <ProfileChip
                    accessibilityLabel={t("profile.favoriteArtistA11y", { name: artist.name })}
                    compact
                    fallbackIcon="account-music"
                    imageUrl={artist.pictureUrl || null}
                    key={`artist-${artist.id}`}
                    label={artist.name}
                    testID={`music-tastes-artist-${artist.id}`}
                  />
                ))}
              </TasteSection>
            ) : null}
            {genres.length > 0 ? (
              <TasteSection title={t("profile.musicTastes.genres")}>
                {genres.map((genre) => (
                  <ProfileChip
                    accessibilityLabel={t("profile.favoriteGenreA11y", { name: genre.name })}
                    compact
                    fallbackIcon="music-note"
                    imageUrl={null}
                    key={`genre-${genre.id}`}
                    label={genre.name}
                    testID={`music-tastes-genre-${genre.id}`}
                  />
                ))}
              </TasteSection>
            ) : null}
          </ScrollView>
          {onEdit ? (
            <Button
              label={t("profile.musicTastes.edit")}
              onPress={onEdit}
              style={styles.edit}
              testID="music-tastes-edit"
              variant="secondary"
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function TasteSection({ children, title }: Readonly<{ children: ReactNode; title: string }>) {
  return (
    <View style={styles.section}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </AppText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: withOpacity("#000000", 0.58) },
  changeSong: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minHeight: 36,
    paddingHorizontal: spacing[1]
  },
  changeSongLabel: {
    color: colors.primary[400],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14
  },
  chips: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  close: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  content: { gap: spacing[5], paddingTop: spacing[3] },
  edit: { marginTop: spacing[4] },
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
    marginTop: spacing[2]
  },
  modal: { flex: 1, justifyContent: "flex-end" },
  section: { gap: spacing[3] },
  sectionTitle: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  sheet: {
    backgroundColor: "#101A17",
    borderColor: withOpacity(colors.primary[400], 0.2),
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    maxHeight: "78%",
    padding: spacing[4]
  },
  title: { color: colors.neutrals[100], fontFamily: fontFamily.primary.bold, fontSize: 20 }
});
