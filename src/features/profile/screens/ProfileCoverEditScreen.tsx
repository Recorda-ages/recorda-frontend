import { useNavigation } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText, Button, ErrorState, Loading, ScreenHeader, useToast } from "@/components/ui";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { getMusicPreferences } from "@/features/onboarding/api/music";
import { MUSIC_PREFERENCES_QUERY_KEY } from "@/features/onboarding/queryKeys";
import { resolveApiAssetUrl, useAuthImageSource } from "@/services/api";
import { colors, fontFamily, spacing } from "@/theme";

import { PROFILE_COVER_MAX_IMAGES, ProfileCover } from "../components/ProfileCoverHeader";
import { useMyProfile } from "../hooks/useMyProfile";
import { type CoverChoice, useProfileCoverMutation } from "../hooks/useProfileCoverMutation";
import { useProfileRecordas } from "../hooks/useProfileRecordas";
import type { ProfileCoverMode, ProfileRead, RecordaGridItem } from "../types";
import { profileCoverCandidates, profileCoverImages } from "../utils/profileCoverImages";

const MODES: ProfileCoverMode[] = ["AUTO", "MUSIC", "PHOTO"];
const PREVIEW_HEIGHT = 150;
const GRID_COLUMNS = 4;
const GRID_GAP = 8;
const PHOTO_WIDTH = 1200;
const PHOTO_QUALITY = 0.8;

async function compressPhoto(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: PHOTO_WIDTH });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: PHOTO_QUALITY, format: SaveFormat.JPEG });
  image.release();
  context.release();
  return result.uri;
}

/**
 * "Editar capa": a live preview on top and three ways to make the cover. Automatic (built
 * from the profile's music, as before), up to 4 pictures picked from the person's music, in
 * the order tapped, or a photo from the gallery.
 */
export function ProfileCoverEditScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { showToast } = useToast();
  const myUserId = useCurrentUser()?.user_id ?? "";
  const profile = useMyProfile();
  const recordas = useProfileRecordas(myUserId || undefined);
  const preferences = useQuery({
    enabled: Boolean(myUserId),
    queryFn: ({ signal }) => getMusicPreferences(signal),
    queryKey: MUSIC_PREFERENCES_QUERY_KEY
  });
  const save = useProfileCoverMutation(myUserId);

  // The choices start from the saved cover, so the editor waits for the profile.
  if (!profile.data) {
    return (
      <View style={styles.screen} testID="profile-cover-edit-screen">
        <StatusBar style="light" />
        <SafeAreaView edges={["top"]} style={styles.content}>
          <ScreenHeader
            backLabel={t("profile.cover.back")}
            backTestID="profile-cover-back"
            onBack={() => navigation.goBack()}
            title={t("profile.cover.title")}
          />
          {profile.isError ? <ErrorState message={t("profile.loadError")} /> : <Loading />}
        </SafeAreaView>
      </View>
    );
  }

  return (
    <CoverEditor
      artists={preferences.data?.artists ?? []}
      onDone={() => navigation.goBack()}
      onError={() => showToast(t("profile.cover.error"))}
      onSaved={() => showToast(t("profile.cover.saved"))}
      profile={profile.data}
      recordaItems={recordas.data?.pages.flatMap((page) => page.items) ?? []}
      save={save}
    />
  );
}

type CoverEditorProps = Readonly<{
  artists: readonly { pictureUrl?: string | null }[];
  onDone: () => void;
  onError: () => void;
  onSaved: () => void;
  profile: ProfileRead;
  recordaItems: readonly RecordaGridItem[];
  save: ReturnType<typeof useProfileCoverMutation>;
}>;

function CoverEditor({
  artists,
  onDone,
  onError,
  onSaved,
  profile,
  recordaItems,
  save
}: CoverEditorProps) {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  // Tiles get a size in points: a percentage width with aspectRatio inside the wrapping
  // row can collapse to nothing on device, which left "My music" empty.
  const tileSize = Math.floor(
    (windowWidth - spacing[5] * 2 - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS
  );
  const current = profile.cover;
  const [mode, setMode] = useState<ProfileCoverMode>(current?.mode ?? "AUTO");
  const [picked, setPicked] = useState<string[]>(
    current?.mode === "MUSIC" ? current.image_urls : []
  );
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const favoriteSong = profile.favorite_song;
  const automatic = profileCoverImages(favoriteSong, artists, recordaItems);
  const candidates = profileCoverCandidates(favoriteSong, artists, recordaItems);
  const savedPhoto = current?.mode === "PHOTO" ? current.photo_url : null;
  const photo = photoUri ?? savedPhoto;

  const preview = mode === "MUSIC" ? picked : mode === "PHOTO" ? (photo ? [photo] : []) : automatic;

  const choice: CoverChoice | null =
    mode === "AUTO"
      ? { mode: "AUTO" }
      : mode === "MUSIC"
        ? picked.length > 0
          ? { imageUrls: picked, mode: "MUSIC" }
          : null
        : photoUri
          ? { mode: "PHOTO", photoUri }
          : null;
  const unchanged =
    (mode === "AUTO" && (current?.mode ?? "AUTO") === "AUTO") ||
    (mode === "MUSIC" &&
      current?.mode === "MUSIC" &&
      picked.join("\n") === current.image_urls.join("\n")) ||
    (mode === "PHOTO" && !photoUri && current?.mode === "PHOTO");

  const togglePick = (url: string) => {
    setPicked((list) =>
      list.includes(url)
        ? list.filter((item) => item !== url)
        : list.length < PROFILE_COVER_MAX_IMAGES
          ? [...list, url]
          : list
    );
  };

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("profile.cover.photoPermissionTitle"), undefined, [
        { style: "cancel", text: t("profile.avatarPermissionCancel") },
        { onPress: () => void Linking.openSettings(), text: t("profile.avatarPermissionSettings") }
      ]);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1
    });
    if (result.canceled || !result.assets[0]) return;
    setPhotoUri(await compressPhoto(result.assets[0].uri));
  };

  const submit = () => {
    if (!choice) return;
    save.mutate(choice, {
      onError,
      onSuccess: () => {
        onSaved();
        onDone();
      }
    });
  };

  return (
    <View style={styles.screen} testID="profile-cover-edit-screen">
      <StatusBar style="light" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.content}>
        <ScreenHeader
          backLabel={t("profile.cover.back")}
          backTestID="profile-cover-back"
          onBack={onDone}
          title={t("profile.cover.title")}
        />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.preview} testID="profile-cover-preview">
            <ProfileCover height={PREVIEW_HEIGHT} imageUrls={preview} />
          </View>

          <View accessibilityRole="radiogroup" style={styles.modes}>
            {MODES.map((option) => {
              const selected = option === mode;
              return (
                <Pressable
                  accessibilityLabel={t(`profile.cover.modes.${option}`)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  key={option}
                  onPress={() => setMode(option)}
                  style={[styles.mode, selected ? styles.modeSelected : null]}
                  testID={`profile-cover-mode-${option}`}
                >
                  <AppText style={[styles.modeLabel, selected ? styles.modeLabelSelected : null]}>
                    {t(`profile.cover.modes.${option}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {mode === "AUTO" ? (
            <AppText style={styles.hint}>{t("profile.cover.autoHint")}</AppText>
          ) : null}

          {mode === "MUSIC" ? (
            <>
              <AppText style={styles.hint}>
                {t("profile.cover.musicHint", {
                  count: picked.length,
                  max: PROFILE_COVER_MAX_IMAGES
                })}
              </AppText>
              {candidates.length === 0 ? (
                <AppText style={styles.hint}>{t("profile.cover.musicEmpty")}</AppText>
              ) : (
                <View style={styles.grid}>
                  {candidates.map((url) => {
                    const order = picked.indexOf(url);
                    return (
                      <CandidateTile
                        disabled={order < 0 && picked.length >= PROFILE_COVER_MAX_IMAGES}
                        key={url}
                        onPress={() => togglePick(url)}
                        order={order >= 0 ? order + 1 : null}
                        size={tileSize}
                        url={url}
                      />
                    );
                  })}
                </View>
              )}
            </>
          ) : null}

          {mode === "PHOTO" ? (
            <>
              <AppText style={styles.hint}>{t("profile.cover.photoHint")}</AppText>
              <Button
                label={photo ? t("profile.cover.photoChange") : t("profile.cover.photoPick")}
                onPress={() => void pickPhoto()}
                testID="profile-cover-photo-pick"
                variant="secondary"
              />
            </>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Button
            disabled={!choice || unchanged}
            label={t("profile.cover.save")}
            loading={save.isPending}
            onPress={submit}
            testID="profile-cover-save"
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

function CandidateTile({
  disabled,
  onPress,
  order,
  size,
  url
}: Readonly<{
  disabled: boolean;
  onPress: () => void;
  order: number | null;
  size: number;
  url: string;
}>) {
  const { t } = useTranslation();
  const source = useAuthImageSource(resolveApiAssetUrl(url));
  return (
    <Pressable
      accessibilityLabel={
        order ? t("profile.cover.pickedA11y", { order }) : t("profile.cover.pickA11y")
      }
      accessibilityRole="checkbox"
      accessibilityState={{ checked: order !== null, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.tile, { height: size, width: size }, disabled ? styles.tileDisabled : null]}
      testID="profile-cover-candidate"
    >
      <Image contentFit="cover" source={source} style={StyleSheet.absoluteFill} />
      {order ? (
        <View style={styles.tileSelected}>
          <View style={styles.badge}>
            <AppText style={styles.badgeText}>{order}</AppText>
          </View>
        </View>
      ) : (
        <View style={styles.tileIdle}>
          <Icon color="rgba(255,255,255,0.85)" size={16} source="plus" />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    backgroundColor: colors.primary[500],
    borderRadius: 999,
    height: 24,
    justifyContent: "center",
    width: 24
  },
  badgeText: {
    color: "#001B14",
    fontFamily: fontFamily.primary.bold,
    fontSize: 13
  },
  content: {
    flex: 1
  },
  footer: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3]
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP
  },
  hint: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing[3]
  },
  mode: {
    alignItems: "center",
    borderRadius: 999,
    flex: 1,
    paddingVertical: 9
  },
  modeLabel: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 14
  },
  modeLabelSelected: {
    color: "#001B14"
  },
  modeSelected: {
    backgroundColor: colors.primary[500]
  },
  modes: {
    backgroundColor: "#1E1E1E",
    borderRadius: 999,
    flexDirection: "row",
    marginBottom: spacing[4],
    marginTop: spacing[5],
    padding: 4
  },
  preview: {
    borderRadius: 18,
    overflow: "hidden"
  },
  screen: {
    backgroundColor: colors.neutrals[900],
    flex: 1
  },
  scroll: {
    paddingBottom: spacing[6],
    paddingHorizontal: spacing[5]
  },
  tile: {
    backgroundColor: colors.neutrals[800],
    borderRadius: 10,
    overflow: "hidden"
  },
  tileDisabled: {
    opacity: 0.35
  },
  tileIdle: {
    alignItems: "flex-end",
    padding: 6,
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  tileSelected: {
    alignItems: "flex-end",
    borderColor: colors.primary[500],
    borderRadius: 10,
    borderWidth: 3,
    padding: 5,
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  }
});
