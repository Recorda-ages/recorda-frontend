import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import { AppText, MarqueeText } from "@/components/ui";
import { resolveApiAssetUrl, useAuthImageSource } from "@/services/api";
import { colors, fontFamily, radius, spacing, withOpacity } from "@/theme";
import { deezerImageAtSize } from "@/utils/deezerImage";

import { useFavoriteSongPreview } from "../hooks/useFavoriteSongPreview";
import {
  ProfileChip,
  ProfileCount,
  type ProfileHeaderCounts,
  type ProfileHeaderFavoriteSong,
  type ProfileHeaderMusicItem
} from "./ProfileHeader";

/** Height of the cover below the status bar; the screen adds the top inset. */
export const PROFILE_COVER_BODY_HEIGHT = 180;
/** At most this many pictures side by side on the cover. */
export const PROFILE_COVER_MAX_IMAGES = 4;

const AVATAR_SIZE = 96;
const AVATAR_OVERLAP = 50;
const EDIT_BADGE_SIZE = 30;
const EDIT_COVER_HEIGHT = 30;
const PLAYER_ART_SIZE = 48;
const PLAY_BUTTON_SIZE = 40;

type ProfileCoverHeaderProps = Readonly<{
  avatarUrl: string | null;
  avatarUploadingOverlay?: boolean;
  counts?: ProfileHeaderCounts | null;
  /** Pictures for the cover, in order. Without any, the cover is a green gradient. */
  coverImageUrls: readonly string[];
  /** Cover height including the status bar area. */
  coverHeight: number;
  favoriteArtists?: readonly ProfileHeaderMusicItem[];
  favoriteGenres?: readonly ProfileHeaderMusicItem[];
  favoriteSong: ProfileHeaderFavoriteSong | null;
  name: string;
  onEditAvatar?: () => void;
  /** Shows the "Editar capa" button on the cover. */
  onEditCover?: () => void;
  onPressFollowers?: () => void;
  onPressFollowing?: () => void;
  /** Changing it stops the favorite song preview, e.g. when another screen covers the profile. */
  songStopToken?: number;
  /** Below the chips, e.g. the StreakHint. */
  streakHintSlot?: ReactNode;
  /** First chip of the row, e.g. a compact StreakBadge. */
  streakSlot?: ReactNode;
  username: string;
  /** Opens every favorite artist and genre; the artist and genre chips become buttons. */
  onOpenMusicTastes?: () => void;
}>;

/**
 * Own profile header, variation 01 "Capa musical" (approved 12/03/2026): a cover made of
 * the person's music pictures, the avatar overlapping it with the counters beside it, the
 * favorite song as a mini player and the streak and music chips in a single row.
 *
 * The screen draws the top buttons over the cover, so they stay reachable while scrolling.
 */
export function ProfileCoverHeader({
  avatarUploadingOverlay = false,
  avatarUrl,
  counts,
  coverHeight,
  coverImageUrls,
  favoriteArtists = [],
  favoriteGenres = [],
  favoriteSong,
  name,
  onEditAvatar,
  onOpenMusicTastes,
  onEditCover,
  onPressFollowers,
  onPressFollowing,
  songStopToken = 0,
  streakHintSlot,
  streakSlot,
  username
}: ProfileCoverHeaderProps) {
  const { t } = useTranslation();
  const hasChips = Boolean(streakSlot) || favoriteArtists.length > 0 || favoriteGenres.length > 0;

  return (
    <View testID="profile-header">
      <ProfileCover height={coverHeight} imageUrls={coverImageUrls} />
      {onEditCover ? (
        <Pressable
          accessibilityLabel={t("profile.cover.edit")}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onEditCover}
          style={({ pressed }) => [
            styles.editCover,
            { top: coverHeight - AVATAR_OVERLAP - EDIT_COVER_HEIGHT - 12 },
            pressed ? styles.editCoverPressed : null
          ]}
          testID="profile-edit-cover"
        >
          <Icon color={colors.neutrals[100]} size={15} source="image-edit-outline" />
          <AppText style={styles.editCoverLabel}>{t("profile.cover.edit")}</AppText>
        </Pressable>
      ) : null}

      <View style={styles.body}>
        <View style={styles.identityRow}>
          <ProfileCoverAvatar
            avatarUrl={avatarUrl}
            name={name}
            onEdit={onEditAvatar}
            uploading={avatarUploadingOverlay}
          />
          {counts ? (
            <View style={styles.counts} testID="profile-counts">
              <ProfileCount
                compact
                label={t("profile.counts.recordas", { count: counts.recordas })}
                value={counts.recordas}
              />
              <ProfileCount
                accessibilityHint={t("profile.counts.followersHint")}
                compact
                label={t("profile.counts.followers", { count: counts.followers })}
                onPress={onPressFollowers}
                testID="profile-count-followers"
                value={counts.followers}
              />
              <ProfileCount
                accessibilityHint={t("profile.counts.followingHint")}
                compact
                label={t("profile.counts.following")}
                onPress={onPressFollowing}
                testID="profile-count-following"
                value={counts.following}
              />
            </View>
          ) : null}
        </View>

        <AppText accessibilityRole="header" numberOfLines={2} style={styles.name}>
          {name}
        </AppText>
        <AppText numberOfLines={1} style={styles.username}>
          @{username}
        </AppText>

        {favoriteSong ? <FavoriteSongPlayer song={favoriteSong} stopToken={songStopToken} /> : null}

        {hasChips ? (
          <ScrollView
            contentContainerStyle={styles.chips}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsScroll}
            testID="profile-chips"
          >
            {streakSlot}
            {favoriteArtists.map((artist) => (
              <ProfileChip
                accessibilityLabel={t("profile.favoriteArtistA11y", { name: artist.name })}
                compact
                fallbackIcon="account-music"
                imageUrl={artist.pictureUrl || null}
                key={`artist-${artist.id}`}
                label={artist.name}
                onPress={onOpenMusicTastes}
                testID={`profile-favorite-artist-${artist.id}`}
                vinyl={false}
              />
            ))}
            {favoriteGenres.map((genre) => (
              <ProfileChip
                accessibilityLabel={t("profile.favoriteGenreA11y", { name: genre.name })}
                compact
                fallbackIcon="music-note"
                imageUrl={null}
                key={`genre-${genre.id}`}
                label={genre.name}
                onPress={onOpenMusicTastes}
                testID={`profile-favorite-genre-${genre.id}`}
                vinyl={false}
              />
            ))}
          </ScrollView>
        ) : null}
        {streakHintSlot}
      </View>
    </View>
  );
}

/**
 * The person's music pictures side by side, darkened at the top (status bar and buttons)
 * and faded into the background at the bottom. Decorative: hidden from screen readers.
 */
/** The cover's pictures side by side over the shade; also the cover editor's preview. */
export function ProfileCover({
  height,
  imageUrls
}: Readonly<{ height: number; imageUrls: readonly string[] }>) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.cover, { height }]}
      testID="profile-cover"
    >
      {imageUrls.length > 0 ? (
        imageUrls
          .slice(0, PROFILE_COVER_MAX_IMAGES)
          .map((url, index) => <CoverTile index={index} key={url} url={url} />)
      ) : (
        <LinearGradient
          colors={[colors.primary[800], colors.secondary[900], colors.neutrals[900]]}
          end={{ x: 0.8, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={StyleSheet.absoluteFill}
          testID="profile-cover-empty"
        />
      )}
      <LinearGradient
        colors={[
          "rgba(0,0,0,0.82)",
          "rgba(0,0,0,0.45)",
          withOpacity(colors.neutrals[900], 0.1),
          withOpacity(colors.neutrals[900], 0.6),
          colors.neutrals[900]
        ]}
        locations={[0, 0.26, 0.45, 0.72, 1]}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

function CoverTile({ index, url }: Readonly<{ index: number; url: string }>) {
  // A quarter of the screen at 3x: the 250 px Deezer picture would look soft.
  const source = useAuthImageSource(resolveApiAssetUrl(deezerImageAtSize(url, 500)));

  return (
    <Image
      contentFit="cover"
      source={source}
      style={styles.coverTile}
      testID={`profile-cover-image-${index}`}
    />
  );
}

type ProfileCoverAvatarProps = Readonly<{
  avatarUrl: string | null;
  name: string;
  onEdit?: () => void;
  uploading: boolean;
}>;

function ProfileCoverAvatar({ avatarUrl, name, onEdit, uploading }: ProfileCoverAvatarProps) {
  const { t } = useTranslation();
  const source = useAuthImageSource(avatarUrl ? resolveApiAssetUrl(avatarUrl) : null);

  const avatar = (
    <View style={styles.avatarRing}>
      {source ? (
        <Image
          accessibilityLabel={t("profile.avatarA11y", { name })}
          contentFit="cover"
          source={source}
          style={styles.avatar}
          testID="profile-avatar"
        />
      ) : (
        <View
          accessibilityLabel={t("profile.avatarA11y", { name })}
          style={[styles.avatar, styles.avatarFallback]}
          testID="profile-avatar-fallback"
        >
          <Icon color={colors.neutrals[400]} size={44} source="account" />
        </View>
      )}
      {uploading ? (
        <View style={styles.avatarOverlay} testID="profile-avatar-uploading">
          <ActivityIndicator color={colors.neutrals[100]} />
        </View>
      ) : null}
    </View>
  );

  if (!onEdit) return avatar;

  return (
    <Pressable
      accessibilityLabel={t("profile.editAvatarA11y")}
      accessibilityRole="button"
      onPress={onEdit}
      testID="profile-edit-avatar"
    >
      {avatar}
      <View pointerEvents="none" style={styles.editBadge} testID="profile-edit-avatar-icon">
        <Icon color={colors.neutrals[900]} size={15} source="pencil" />
      </View>
    </Pressable>
  );
}

type FavoriteSongPlayerProps = Readonly<{
  song: ProfileHeaderFavoriteSong;
  stopToken: number;
}>;

/** The favorite song as a mini player: cover, title and artist, progress and play/pause. */
function FavoriteSongPlayer({ song, stopToken }: FavoriteSongPlayerProps) {
  const { t } = useTranslation();
  const preview = useFavoriteSongPreview(song.previewUrl ?? null, stopToken);
  // The cover may come as "" when Deezer has none (backend ADR 0001).
  const artSource = useAuthImageSource(song.coverUrl ? resolveApiAssetUrl(song.coverUrl) : null);

  return (
    <View
      accessibilityLabel={t("profile.favoriteSongA11y", {
        artist: song.artistName,
        title: song.title
      })}
      style={styles.player}
      testID="profile-favorite-song"
    >
      {artSource ? (
        <Image contentFit="cover" source={artSource} style={styles.playerArt} />
      ) : (
        <View style={[styles.playerArt, styles.playerArtFallback]}>
          <Icon color={colors.primary[500]} size={22} source="music-note" />
        </View>
      )}
      <View style={styles.playerText}>
        <AppText style={styles.playerEyebrow}>{t("profile.favoriteSongLabel")}</AppText>
        <MarqueeText style={styles.playerTitle}>
          {song.title}
          <AppText style={styles.playerArtist}>{` · ${song.artistName}`}</AppText>
        </MarqueeText>
        {preview.canPlay ? (
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${Math.round(preview.progress * 100)}%` }]}
              testID="profile-favorite-song-progress"
            />
          </View>
        ) : null}
      </View>
      {preview.canPlay ? (
        <Pressable
          accessibilityLabel={
            preview.isPlaying ? t("profile.pauseFavoriteSong") : t("profile.playFavoriteSong")
          }
          accessibilityRole="button"
          accessibilityState={{ selected: preview.isPlaying }}
          hitSlop={6}
          onPress={() => void preview.toggle()}
          style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}
          testID="profile-favorite-song-toggle"
        >
          <Icon
            color={colors.neutrals[900]}
            size={22}
            source={preview.isPlaying ? "pause" : "play"}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  editCover: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    height: EDIT_COVER_HEIGHT,
    paddingHorizontal: 12,
    position: "absolute",
    right: 16
  },
  editCoverLabel: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  editCoverPressed: {
    opacity: 0.8
  },
  avatar: {
    borderRadius: AVATAR_SIZE / 2,
    height: AVATAR_SIZE,
    width: AVATAR_SIZE
  },
  avatarFallback: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    justifyContent: "center"
  },
  avatarOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: AVATAR_SIZE / 2,
    bottom: 4,
    justifyContent: "center",
    left: 4,
    position: "absolute",
    right: 4,
    top: 4
  },
  // The ring in the background color separates the avatar from the cover.
  avatarRing: {
    backgroundColor: colors.neutrals[900],
    borderRadius: (AVATAR_SIZE + 8) / 2,
    padding: 4
  },
  body: {
    marginTop: -AVATAR_OVERLAP,
    paddingHorizontal: spacing[5]
  },
  chips: {
    gap: spacing[2],
    paddingRight: spacing[5]
  },
  // Bleeds to the right edge so the row scrolls past the padding.
  chipsScroll: {
    marginRight: -spacing[5],
    marginTop: spacing[3]
  },
  counts: {
    flexDirection: "row",
    gap: spacing[4],
    paddingBottom: spacing[2]
  },
  cover: {
    backgroundColor: colors.neutrals[800],
    flexDirection: "row",
    left: 0,
    overflow: "hidden",
    right: 0
  },
  coverTile: {
    flex: 1,
    height: "100%"
  },
  editBadge: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderColor: colors.neutrals[900],
    borderRadius: EDIT_BADGE_SIZE / 2,
    borderWidth: 3,
    bottom: 2,
    height: EDIT_BADGE_SIZE,
    justifyContent: "center",
    position: "absolute",
    right: 0,
    width: EDIT_BADGE_SIZE
  },
  identityRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  name: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.extraBold,
    fontSize: 28,
    letterSpacing: -0.6,
    marginTop: spacing[2]
  },
  playButton: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: PLAY_BUTTON_SIZE / 2,
    height: PLAY_BUTTON_SIZE,
    justifyContent: "center",
    width: PLAY_BUTTON_SIZE
  },
  player: {
    alignItems: "center",
    backgroundColor: colors.secondary[900],
    borderColor: withOpacity(colors.primary[500], 0.12),
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing[3],
    marginTop: spacing[4],
    paddingLeft: 10,
    paddingRight: spacing[3],
    paddingVertical: 10
  },
  playerArt: {
    borderRadius: 10,
    height: PLAYER_ART_SIZE,
    width: PLAYER_ART_SIZE
  },
  playerArtFallback: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    justifyContent: "center"
  },
  playerArtist: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular
  },
  playerEyebrow: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  playerText: {
    flex: 1,
    minWidth: 0
  },
  playerTitle: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 15,
    marginTop: 2
  },
  pressed: {
    opacity: 0.8
  },
  progressFill: {
    backgroundColor: colors.primary[500],
    borderRadius: radius.full,
    height: "100%"
  },
  progressTrack: {
    backgroundColor: colors.neutrals[700],
    borderRadius: radius.full,
    height: 3,
    marginTop: 7,
    overflow: "hidden"
  },
  username: {
    color: colors.neutrals[400],
    fontSize: 15,
    marginTop: 1
  }
});
