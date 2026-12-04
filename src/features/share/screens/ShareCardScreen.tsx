import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Image } from "expo-image";
import { createVideoPlayer, type VideoThumbnail } from "expo-video";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  type AlertButton,
  Image as RNImage,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
  useWindowDimensions
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import { Icon } from "react-native-paper";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, Button } from "@/components/ui";
import { ShareCardArt } from "@/features/share/components/ShareCardArt";
import {
  BACKGROUND_COLORS,
  CARD_BASE_H,
  CARD_BASE_W,
  DEFAULT_BACKGROUNDS,
  PHOTO_ASPECT,
  SHARE_CARD_STYLES,
  STYLE_BACKGROUNDS,
  type ShareCardBackgroundId,
  type ShareCardStyleId
} from "@/features/share/components/shareCardDesigns";
import {
  saveCardToGallery,
  shareCardToInstagramStories
} from "@/features/share/services/cardExport";
import { AUTH_TOKEN_KEY, isApiUrl, useAuthImageSource } from "@/services/api";
import { secureStorage } from "@/services/storage";
import { baseColors, colors, fontFamily, radius, spacing, withOpacity } from "@/theme";

type MediaSource = string | VideoThumbnail;

const GLOW_SOURCE = require("@/assets/images/glow.png");
const COVER_LOAD_TIMEOUT_MS = 4000;

// Export canvas size (Full HD portrait). The card is drawn at CARD_BASE_W × CARD_BASE_H points
// and scaled up to it, so the export is the preview, only bigger.
const EXPORT_W = 1080;
const EXPORT_H = 1920;
const EXPORT_SCALE = EXPORT_W / CARD_BASE_W;

const CARD_PREVIEW_MAX_H = 440;
// Header, subtitle, style tabs, background row and buttons.
const NON_PREVIEW_CONTENT_H = 370;

function showFeedback(title: string, message: string, buttons?: AlertButton[]) {
  if (Platform.OS === "web") {
    window.alert(`${title}\n${message}`);
    return;
  }

  Alert.alert(title, message, buttons);
}

async function createWebVideoThumbnail(mediaUri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.preload = "auto";

    const cleanup = () => {
      video.removeEventListener("loadeddata", handleLoadedData);
      video.removeEventListener("error", handleError);
      video.removeAttribute("src");
      video.load();
    };

    const handleLoadedData = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext("2d");
        if (!context || canvas.width === 0 || canvas.height === 0) {
          throw new Error("Video frame is unavailable");
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const thumbnail = canvas.toDataURL("image/png");
        cleanup();
        resolve(thumbnail);
      } catch (error) {
        cleanup();
        reject(error);
      }
    };

    const handleError = () => {
      cleanup();
      reject(new Error("Unable to load the video frame"));
    };

    video.addEventListener("loadeddata", handleLoadedData, { once: true });
    video.addEventListener("error", handleError, { once: true });
    video.src = mediaUri;
    video.load();
  });
}

// Native image/video tools can't send auth headers, so protected media is downloaded first.
// The token is read from storage directly: the cached query may not be loaded yet on first render.
// Only our API gets the token; local files and other hosts are handed to the native tools as-is.
// `downloaded` marks a temporary copy this screen created, to be deleted after use.
async function resolveLocalMediaUri(uri: string): Promise<{ downloaded: boolean; uri: string }> {
  if (!/^https?:\/\//.test(uri) || !isApiUrl(uri)) return { downloaded: false, uri };
  const token = await secureStorage.getItem(AUTH_TOKEN_KEY);
  if (!token) return { downloaded: false, uri };
  const file = await File.downloadFileAsync(uri, Paths.cache, {
    headers: { Authorization: `Bearer ${token}` },
    idempotent: true
  });
  return { downloaded: true, uri: file.uri };
}

/** Deletes a temporary file this screen created (downloads, crops, captures). */
function deleteTemporaryFile(uri: string | null | undefined) {
  if (!uri?.startsWith("file://")) return;
  try {
    new File(uri).delete();
  } catch {
    // Already gone, or never written: nothing to clean up.
  }
}

async function createVideoThumbnail(mediaUri: string): Promise<MediaSource> {
  if (Platform.OS === "web") {
    return createWebVideoThumbnail(mediaUri);
  }

  const local = await resolveLocalMediaUri(mediaUri);
  // On iOS the constructor loads its source in the background, and thumbnails of a player
  // without a loaded item come back as an empty list; replaceAsync resolves once it's loaded.
  const player = createVideoPlayer(null);
  try {
    await player.replaceAsync(local.uri);
    const [thumbnail] = await player.generateThumbnailsAsync(0);
    if (!thumbnail) {
      throw new Error("Video frame is unavailable");
    }
    return thumbnail;
  } finally {
    player.release();
    // The frame is decoded into memory; the downloaded copy of the video isn't needed.
    if (local.downloaded) deleteTemporaryFile(local.uri);
  }
}

export function ShareCardScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ShareCard">>();
  const { mediaUri, mediaType, songTitle, artistName, coverUrl, description } = route.params;
  const caption = description?.trim() || null;
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const authMediaSource = useAuthImageSource(mediaUri);

  const [design, setDesign] = useState<ShareCardStyleId>("blur");
  // Each style keeps its own background, so switching styles back and forth keeps the choice.
  const [backgrounds, setBackgrounds] = useState(DEFAULT_BACKGROUNDS);
  const background = backgrounds[design];
  const [showCaption, setShowCaption] = useState(true);
  const [exportingAction, setExportingAction] = useState<"stories" | "save" | null>(null);
  const isExporting = exportingAction !== null;
  const [videoThumbnail, setVideoThumbnail] = useState<{
    mediaUri: string;
    source: MediaSource;
  } | null>(null);
  const [failedVideoUri, setFailedVideoUri] = useState<string | null>(null);
  const [capturedMediaSource, setCapturedMediaSource] = useState<MediaSource | null>(null);

  const exportRef = useRef<ViewShotRef>(null);
  // The export captures the album cover from a remote URL; capturing before it has loaded
  // leaves a blank square. Settles on load or error, with a timeout as the last resort.
  const coverState = useRef<{ settled: boolean; waiters: (() => void)[] }>({
    settled: !coverUrl,
    waiters: []
  });

  const markCoverSettled = () => {
    coverState.current.settled = true;
    coverState.current.waiters.splice(0).forEach((resolve) => resolve());
  };

  const waitForCover = () =>
    new Promise<void>((resolve) => {
      if (coverState.current.settled) {
        resolve();
        return;
      }
      const timer = setTimeout(resolve, COVER_LOAD_TIMEOUT_MS);
      coverState.current.waiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  const exportInProgress = useRef(false);

  const previewHeight = Math.min(
    CARD_PREVIEW_MAX_H,
    Math.max(280, height - insets.top - insets.bottom - NON_PREVIEW_CONTENT_H)
  );
  const previewScale = previewHeight / CARD_BASE_H;
  const isMediaLoading =
    mediaType === "video" && videoThumbnail?.mediaUri !== mediaUri && failedVideoUri !== mediaUri;
  const previewMediaSource =
    mediaType === "video"
      ? videoThumbnail?.mediaUri === mediaUri
        ? videoThumbnail.source
        : null
      : authMediaSource;

  useEffect(() => {
    if (mediaType !== "video") {
      return;
    }

    let isCurrent = true;

    void createVideoThumbnail(mediaUri)
      .then((thumbnail) => {
        if (isCurrent) {
          setVideoThumbnail({ mediaUri, source: thumbnail });
        }
      })
      .catch((error) => {
        console.error("Video thumbnail error:", error);
        if (isCurrent) {
          setFailedVideoUri(mediaUri);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [mediaType, mediaUri]);

  async function handleExport(action: "stories" | "save") {
    if (exportInProgress.current) return;
    if (!exportRef.current) {
      showFeedback(
        t(action === "stories" ? "shareCard.shareErrorTitle" : "shareCard.saveErrorTitle"),
        t(action === "stories" ? "shareCard.shareErrorMessage" : "shareCard.saveErrorMessage")
      );
      return;
    }

    exportInProgress.current = true;
    setExportingAction(action);
    // Files created for this export only; the source media (e.g. a fresh camera capture
    // still used by the draft) is never deleted.
    const temporaryFiles: string[] = [];
    try {
      let mediaSource: MediaSource | null = null;
      if (mediaType === "video") {
        mediaSource = videoThumbnail?.mediaUri === mediaUri ? videoThumbnail.source : null;
        if (!mediaSource) {
          mediaSource = await createVideoThumbnail(mediaUri);
          setVideoThumbnail({ mediaUri, source: mediaSource });
          setFailedVideoUri(null);
        }
      } else if (mediaUri) {
        // Crop the photo to the selected style's frame, matching the preview's cover fit.
        const localPhoto = await resolveLocalMediaUri(mediaUri);
        if (localPhoto.downloaded) temporaryFiles.push(localPhoto.uri);
        const localPhotoUri = localPhoto.uri;
        const { width: imgW, height: imgH } = await new Promise<{ width: number; height: number }>(
          (resolve, reject) =>
            RNImage.getSize(localPhotoUri, (w, h) => resolve({ width: w, height: h }), reject)
        );

        const targetAspect = PHOTO_ASPECT[design];
        const imgAspect = imgW / imgH;

        let cropX: number, cropY: number, cropW: number, cropH: number;
        if (imgAspect > targetAspect) {
          cropH = imgH;
          cropW = Math.round(imgH * targetAspect);
          cropX = Math.round((imgW - cropW) / 2);
          cropY = 0;
        } else {
          cropW = imgW;
          cropH = Math.round(imgW / targetAspect);
          cropX = 0;
          cropY = Math.round((imgH - cropH) / 2);
        }

        const context = ImageManipulator.manipulate(localPhotoUri);
        try {
          context.crop({ height: cropH, originX: cropX, originY: cropY, width: cropW });
          const cropped = await context.renderAsync();
          const result = await cropped.saveAsync({ compress: 1, format: SaveFormat.PNG });
          mediaSource = result.uri;
          temporaryFiles.push(result.uri);
        } finally {
          context.release();
        }
      }

      // Update the export canvas before capturing it.
      setCapturedMediaSource(mediaSource);
      await Promise.all([new Promise<void>((resolve) => setTimeout(resolve, 150)), waitForCover()]);

      // Capture the export canvas at 1080×1920.
      const exportUri = await exportRef.current.capture();
      temporaryFiles.push(exportUri);
      if (action === "stories") {
        const result = await shareCardToInstagramStories(exportUri);
        showFeedback(
          t(result === "shared" ? "shareCard.storiesOpenedTitle" : "shareCard.fallbackTitle"),
          t(
            result === "shared"
              ? "shareCard.storiesOpenedMessage"
              : Platform.OS === "web"
                ? "shareCard.webFallbackMessage"
                : "shareCard.fallbackMessage"
          )
        );
      } else {
        const result = await saveCardToGallery(exportUri);
        if (result === "saved") {
          showFeedback(t("shareCard.savedTitle"), t("shareCard.savedMessage"));
        } else {
          // Once denied, asking again does nothing: point to the settings (FIX-05).
          showFeedback(
            t("shareCard.permissionDeniedTitle"),
            t("shareCard.permissionDeniedMessage"),
            [
              { style: "cancel", text: t("shareCard.permissionCancel") },
              {
                onPress: () => void Linking.openSettings().catch(() => undefined),
                text: t("shareCard.permissionSettings")
              }
            ]
          );
        }
      }
    } catch (error) {
      console.error("Card export error:", error);
      showFeedback(
        t(action === "stories" ? "shareCard.shareErrorTitle" : "shareCard.saveErrorTitle"),
        t(action === "stories" ? "shareCard.shareErrorMessage" : "shareCard.saveErrorMessage")
      );
    } finally {
      // Sharing and saving have finished with the files by now (the share sheet and the
      // gallery keep their own copies).
      temporaryFiles.forEach(deleteTemporaryFile);
      setCapturedMediaSource(null);
      exportInProgress.current = false;
      setExportingAction(null);
    }
  }

  const art = {
    artistName,
    background,
    caption,
    coverUrl,
    design,
    showCaption,
    songTitle
  };

  return (
    <SafeAreaView style={styles.screen} testID="share-card-screen">
      <StatusBar style="light" />

      {/* Radial green glow centered on screen */}
      <View style={styles.background} pointerEvents="none">
        <RNImage
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          resizeMode="contain"
          source={GLOW_SOURCE}
          style={[
            styles.glow,
            {
              width: width * 2.1,
              height: width * 2.1,
              top: height / 2 - (width * 2.1) / 2,
              left: width / 2 - (width * 2.1) / 2
            }
          ]}
        />
      </View>

      {/* Header */}
      <View style={styles.header}>
        <Pressable
          accessibilityLabel={t("shareCard.back")}
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => navigation.goBack()}
          style={styles.headerAction}
        >
          <Icon color={colors.neutrals[100]} size={32} source="chevron-left" />
        </Pressable>
        <AppText style={styles.headerTitle} variant="headline4">
          {t("shareCard.title")}
        </AppText>
        <View style={styles.headerAction} />
      </View>

      {/* Subtitle */}
      <AppText style={styles.subtitle} variant="headline4">
        {t("shareCard.subtitle")}
      </AppText>

      {/* Style tabs */}
      <View accessibilityRole="tablist" style={styles.styleTabs} testID="share-card-styles">
        {SHARE_CARD_STYLES.map((id) => {
          const selected = design === id;
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              aria-selected={selected}
              key={id}
              onPress={() => setDesign(id)}
              style={[styles.styleTab, selected && styles.styleTabSelected]}
              testID={`share-card-style-${id}`}
            >
              <AppText style={[styles.styleTabLabel, selected && styles.styleTabLabelSelected]}>
                {t(`shareCard.styles.${id}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Preview area — visual only, not exported */}
      <View testID="share-card-preview" style={[styles.previewArea, { height: previewHeight }]}>
        <View
          testID="share-card-card"
          style={[styles.card, { height: previewHeight, width: CARD_BASE_W * previewScale }]}
        >
          <ShareCardArt
            {...art}
            loading={isMediaLoading}
            mediaSource={previewMediaSource ?? null}
            scale={previewScale}
            testIDs={{ photo: "share-card-media", progress: "share-card-media-progress" }}
          />
        </View>
      </View>

      {/* Background choices and the caption switch */}
      <View style={styles.optionsRow}>
        <ScrollView
          accessibilityLabel={t("shareCard.background")}
          accessibilityRole="radiogroup"
          contentContainerStyle={styles.presetsContent}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.presets}
          testID="share-card-presets"
        >
          {STYLE_BACKGROUNDS[design].map((id: ShareCardBackgroundId) => {
            const selected = background === id;
            return (
              <Pressable
                accessibilityLabel={t(`shareCard.backgrounds.${id}`)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                hitSlop={4}
                key={id}
                onPress={() => setBackgrounds((current) => ({ ...current, [design]: id }))}
                style={[styles.presetItem, selected && styles.presetItemSelected]}
                testID={`share-card-preset-${id}`}
              >
                {id === "photo" || id === "album" ? (
                  (id === "album" ? coverUrl : previewMediaSource) ? (
                    <Image
                      blurRadius={6}
                      contentFit="cover"
                      source={id === "album" ? coverUrl : previewMediaSource}
                      style={styles.presetFill}
                    />
                  ) : (
                    <Icon
                      color={colors.neutrals[100]}
                      size={18}
                      source={id === "album" ? "album" : "image-outline"}
                    />
                  )
                ) : (
                  <View style={[styles.presetFill, { backgroundColor: BACKGROUND_COLORS[id] }]} />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
        {caption ? (
          <View style={styles.captionToggle}>
            <AppText style={styles.captionLabel}>{t("shareCard.caption")}</AppText>
            <Switch
              accessibilityLabel={t("shareCard.caption")}
              accessibilityState={{ checked: showCaption }}
              onValueChange={setShowCaption}
              testID="share-card-caption-toggle"
              thumbColor={colors.neutrals[100]}
              trackColor={{ false: colors.neutrals[600], true: colors.primary[700] }}
              value={showCaption}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.actionRow}>
        <Button
          disabled={isExporting || isMediaLoading}
          label={t("shareCard.instagramStories")}
          loading={exportingAction === "stories" || isMediaLoading}
          onPress={() => void handleExport("stories")}
          style={styles.shareButton}
        />
        <Pressable
          accessibilityRole="button"
          disabled={isExporting || isMediaLoading}
          accessibilityLabel={t("shareCard.download")}
          onPress={() => void handleExport("save")}
          style={[
            styles.downloadButton,
            (isExporting || isMediaLoading) && styles.shareButtonDisabled
          ]}
        >
          {exportingAction === "save" ? (
            <ActivityIndicator
              testID="share-card-export-progress"
              color={colors.primary[500]}
              size="small"
            />
          ) : (
            <AppText style={styles.downloadButtonLabel} variant="buttonLarge">
              {t("shareCard.download")}
            </AppText>
          )}
        </Pressable>
      </View>

      {/* Off-screen export canvas — 1080×1920. Always mounted, so the (remote) album cover is
          already loaded when the card is captured; only the photo waits for the export. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        testID="share-card-export-canvas"
        style={styles.exportContainer}
      >
        <ViewShot
          ref={exportRef}
          options={{
            format: "png",
            quality: 1,
            result: Platform.OS === "web" ? "data-uri" : "tmpfile"
          }}
          style={styles.exportCanvas}
        >
          <ShareCardArt
            {...art}
            mediaSource={capturedMediaSource}
            onCoverSettled={markCoverSettled}
            scale={EXPORT_SCALE}
            testIDs={{ cover: "export-cover", media: "share-card-export-media" }}
          />
        </ViewShot>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: "row",
    gap: spacing[3],
    marginBottom: spacing[3],
    marginHorizontal: spacing[4],
    marginTop: spacing[4]
  },
  background: {
    bottom: 0,
    left: 0,
    overflow: "hidden",
    position: "absolute",
    right: 0,
    top: 0
  },
  captionLabel: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  captionToggle: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing[2],
    paddingRight: spacing[4]
  },
  card: {
    borderRadius: 20,
    overflow: "hidden"
  },
  downloadButton: {
    alignItems: "center",
    borderColor: colors.primary[500],
    borderRadius: radius.full,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 58,
    paddingHorizontal: spacing[2]
  },
  downloadButtonLabel: {
    color: colors.primary[500],
    fontSize: 14,
    textAlign: "center"
  },
  exportCanvas: {
    height: EXPORT_H,
    width: EXPORT_W
  },
  exportContainer: {
    height: EXPORT_H,
    left: -EXPORT_W * 2,
    position: "absolute",
    top: 0,
    width: EXPORT_W
  },
  glow: {
    opacity: 0.75,
    position: "absolute"
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    height: 64,
    justifyContent: "space-between",
    paddingHorizontal: spacing[4]
  },
  headerAction: {
    justifyContent: "center",
    width: 48
  },
  headerTitle: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold
  },
  optionsRow: {
    alignItems: "center",
    flexDirection: "row",
    marginTop: spacing[3]
  },
  presetFill: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  presetItem: {
    alignItems: "center",
    borderColor: withOpacity(baseColors.white, 0.25),
    borderRadius: radius.full,
    borderWidth: 1,
    height: 36,
    justifyContent: "center",
    overflow: "hidden",
    width: 36
  },
  presetItemSelected: {
    borderColor: baseColors.white,
    borderWidth: 2.5
  },
  presets: {
    flexGrow: 1
  },
  presetsContent: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2]
  },
  previewArea: {
    alignItems: "center",
    flexGrow: 0,
    flexShrink: 0,
    justifyContent: "center",
    position: "relative"
  },
  screen: {
    backgroundColor: colors.neutrals[900],
    flex: 1
  },
  shareButton: {
    flex: 1,
    paddingHorizontal: spacing[2]
  },
  shareButtonDisabled: {
    opacity: 0.7
  },
  styleTab: {
    alignItems: "center",
    borderRadius: radius.full,
    flex: 1,
    paddingVertical: spacing[2]
  },
  styleTabLabel: {
    color: colors.neutrals[300],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  styleTabLabelSelected: {
    color: colors.neutrals[900]
  },
  styleTabSelected: {
    backgroundColor: colors.primary[500]
  },
  styleTabs: {
    backgroundColor: withOpacity(baseColors.white, 0.08),
    borderRadius: radius.full,
    flexDirection: "row",
    marginBottom: spacing[3],
    marginHorizontal: spacing[6],
    padding: 3
  },
  subtitle: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.bold,
    paddingBottom: spacing[2],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    textAlign: "center"
  }
});
