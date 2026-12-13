import { useFocusEffect, useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { CameraMode } from "expo-camera";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Animated, Linking, PanResponder, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, GlassBackground, VIGNETTE_BASE_COLOR } from "@/components/ui";
import { useBottomTabNavigation } from "@/features/feed/navigation/useBottomTabNavigation";
import { useAppForeground } from "@/hooks/useAppForeground";
import { CameraThemePill, useTodayTheme } from "@/features/daily-theme";
import { SCREEN_TOP_BAR_HEIGHT, THEME_ROW_HEIGHT, useMediaFrame } from "@/hooks/useAppLayout";
import { baseColors, colors, fontFamily, withOpacity } from "@/theme";

import { CameraPermissionPanel } from "../components/CameraPermissionPanel";
import { CapturedMedia, type CapturedShot } from "../components/CapturedMedia";
import { GlossButton } from "../components/GlossButton";
import { MusicPickerSheet } from "../components/MusicPickerSheet";
import { useRecordaDraft } from "../context/RecordaDraftContext";
import { cropPhotoToFrame, NO_PHOTO_ADJUST, type PhotoAdjust } from "../utils/cropToFrame";
import { PinchZoomTracker } from "../utils/pinchZoom";

const HOLD_THRESHOLD_MS = 300;
const MAX_VIDEO_DURATION_SECONDS = 60;
const MAX_VIDEO_DURATION_MS = MAX_VIDEO_DURATION_SECONDS * 1000;
const MAX_ZOOM = 0.5;
// iOS lenses. The default back camera is the virtual multi-lens one, whose widest zoom is
// the ultra-wide (0.5x), so the camera opened at 0.5x. 1x is the wide-angle lens.
const WIDE_LENS = "AVCaptureDeviceTypeBuiltInWideAngleCamera";
const ULTRA_WIDE_LENS = "AVCaptureDeviceTypeBuiltInUltraWideCamera";

export function CameraScreen() {
  const { t } = useTranslation();
  const [cameraPermission, requestCameraPermission, getCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission, getMicrophonePermission] =
    useMicrophonePermissions();
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [flash, setFlash] = useState<"off" | "on">("off");
  // The photo or video just taken or picked: shown in the frame until it is kept or redone.
  const [shot, setShot] = useState<CapturedShot | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isMusicSheetOpen, setIsMusicSheetOpen] = useState(false);
  const isConfirmingRef = useRef(false);
  // Only the latest crop lands in the draft, when the person keeps adjusting the photo.
  const cropRequestRef = useRef(0);
  // The hint goes away once the person has moved this photo.
  const [adjustedUri, setAdjustedUri] = useState<string | null>(null);
  const draft = useRecordaDraft();
  // Continuar without a song opens the music sheet first, then goes on once one is picked.
  const continueAfterSongRef = useRef(false);
  const showTab = useBottomTabNavigation();
  const { data: todayTheme } = useTodayTheme();
  // Same row as the Feed's, so the frame stays lined up with the Feed's media.
  const frame = useMediaFrame(todayTheme ? THEME_ROW_HEIGHT : 0);
  const insets = useSafeAreaInsets();
  const [cameraMode, setCameraMode] = useState<CameraMode>("picture");
  const [isRecording, setIsRecording] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const isFocused = useIsFocused();
  const cameraRef = useRef<CameraView>(null);
  const [zoom, setZoom] = useState(0);
  const [lenses, setLenses] = useState<readonly string[]>([]);
  const [isUltraWide, setIsUltraWide] = useState(false);
  const [pinch] = useState(() => new PinchZoomTracker(MAX_ZOOM));
  const pinchHandlers = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (event) => event.nativeEvent.touches.length === 2,
        onMoveShouldSetPanResponderCapture: (event) => event.nativeEvent.touches.length === 2,
        onPanResponderMove: (event) => setZoom(pinch.update(event.nativeEvent.touches)),
        onPanResponderRelease: () => pinch.end(),
        onPanResponderTerminate: () => pinch.end(),
        onPanResponderTerminationRequest: () => false
      }).panHandlers,
    [pinch]
  );
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraModeRef = useRef<CameraMode>("picture");
  const cameraReadyResolver = useRef<(() => void) | null>(null);
  const hasRequestedRecordingStopRef = useRef(false);
  const isCameraReadyRef = useRef(false);
  const isCapturingPhotoRef = useRef(false);
  const isFocusedRef = useRef(isFocused);
  const isMountedRef = useRef(true);
  const isRecordingRef = useRef(false);
  const isStartingRecordingRef = useRef(false);
  const shouldStopRecordingWhenReadyRef = useRef(false);
  const skipPhotoOnPressOutRef = useRef(false);
  const [captureButtonScale] = useState(() => new Animated.Value(1));
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;

      if (holdTimer.current) {
        clearTimeout(holdTimer.current);
        holdTimer.current = null;
      }

      if (recordingTimeout.current) {
        clearTimeout(recordingTimeout.current);
        recordingTimeout.current = null;
      }

      cameraReadyResolver.current?.();
      cameraReadyResolver.current = null;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;

      return () => {
        isFocusedRef.current = false;

        if (holdTimer.current) {
          clearTimeout(holdTimer.current);
          holdTimer.current = null;
        }

        if (recordingTimeout.current) {
          clearTimeout(recordingTimeout.current);
          recordingTimeout.current = null;
        }

        cameraReadyResolver.current?.();
        cameraReadyResolver.current = null;

        if (!hasRequestedRecordingStopRef.current) {
          hasRequestedRecordingStopRef.current = true;
          shouldStopRecordingWhenReadyRef.current = true;

          if (isRecordingRef.current) {
            void cameraRef.current?.stopRecording();
          }
        }

        cameraModeRef.current = "picture";
        isCameraReadyRef.current = false;
        isCapturingPhotoRef.current = false;
        isRecordingRef.current = false;
        isStartingRecordingRef.current = false;
        skipPhotoOnPressOutRef.current = false;

        if (isMountedRef.current) {
          setCameraMode("picture");
          setIsCameraReady(false);
          setIsRecording(false);
        }
      };
    }, [])
  );

  useEffect(() => {
    if (isFocused) {
      isFocusedRef.current = true;
    }

    if (!isFocused) {
      isCameraReadyRef.current = false;
    }
  }, [isFocused]);

  // Coming back from the system settings: the permission hooks only read the status on
  // mount, so a permission turned on over there would leave this screen stuck (FIX-05).
  const isForeground = useAppForeground();
  const hasAllPermissions = Boolean(cameraPermission?.granted && microphonePermission?.granted);
  useEffect(() => {
    if (!isForeground || hasAllPermissions) return;
    void getCameraPermission();
    void getMicrophonePermission();
  }, [getCameraPermission, getMicrophonePermission, hasAllPermissions, isForeground]);

  if (!cameraPermission || !microphonePermission) {
    return null;
  }

  const missingPermissions = [cameraPermission, microphonePermission].filter(
    (permission) => !permission.granted
  );
  const needsPermission = missingPermissions.length > 0;
  // Denied for good ("don't ask again" on Android, any denial on iOS): the system dialog
  // no longer shows up, so the only way forward is the app's page in the settings.
  const isPermissionBlocked = missingPermissions.some((permission) => !permission.canAskAgain);

  async function handlePermissionPrimary() {
    if (isPermissionBlocked) {
      await Linking.openSettings().catch(() => undefined);
      return;
    }

    if (!cameraPermission?.granted) await requestCameraPermission();
    if (!microphonePermission?.granted) await requestMicrophonePermission();
  }

  function clearHoldTimer() {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  function clearRecordingTimeout() {
    if (recordingTimeout.current) {
      clearTimeout(recordingTimeout.current);
      recordingTimeout.current = null;
    }
  }

  function resolveCameraReadyWaiter() {
    cameraReadyResolver.current?.();
    cameraReadyResolver.current = null;
  }

  function setCameraReady(nextIsCameraReady: boolean) {
    isCameraReadyRef.current = nextIsCameraReady;

    if (isMountedRef.current) {
      setIsCameraReady(nextIsCameraReady);
    }
  }

  function setRecordingState(nextIsRecording: boolean) {
    if (isMountedRef.current) {
      setIsRecording(nextIsRecording);
    }
  }

  function markCameraNotReady() {
    setCameraReady(false);
  }

  function handleCameraReady() {
    if (!isMountedRef.current) {
      return;
    }

    setCameraReady(true);
    resolveCameraReadyWaiter();
    // The lens list is only needed for the 0.5x / 1x picker; an older device just has none.
    cameraRef.current
      ?.getAvailableLensesAsync?.()
      .then((available) => {
        if (isMountedRef.current) updateLenses(available);
      })
      .catch(() => undefined);
  }

  function resetCameraModeToPicture() {
    if (cameraModeRef.current === "picture") {
      return;
    }

    cameraModeRef.current = "picture";
    markCameraNotReady();

    if (isMountedRef.current) {
      setCameraMode("picture");
    }
  }

  function prepareCameraMode(nextMode: CameraMode) {
    if (!isMountedRef.current || !isFocusedRef.current) {
      return Promise.resolve();
    }

    if (cameraModeRef.current === nextMode && isCameraReadyRef.current) {
      return Promise.resolve();
    }

    resolveCameraReadyWaiter();
    cameraModeRef.current = nextMode;
    markCameraNotReady();

    if (isMountedRef.current) {
      setCameraMode(nextMode);
    }

    return new Promise<void>((resolve) => {
      cameraReadyResolver.current = resolve;
    });
  }

  function requestStopRecording() {
    if (hasRequestedRecordingStopRef.current) {
      return;
    }

    hasRequestedRecordingStopRef.current = true;
    shouldStopRecordingWhenReadyRef.current = true;

    if (isStartingRecordingRef.current) {
      resolveCameraReadyWaiter();
    }

    if (isRecordingRef.current) {
      void cameraRef.current?.stopRecording();
    }
  }

  async function handleTakePhoto() {
    if (
      !isFocusedRef.current ||
      !isCameraReadyRef.current ||
      isCapturingPhotoRef.current ||
      isRecordingRef.current ||
      isStartingRecordingRef.current
    ) {
      return;
    }

    isCapturingPhotoRef.current = true;

    try {
      await prepareCameraMode("picture");

      if (!isFocusedRef.current || !cameraRef.current) {
        return;
      }

      const photo = await cameraRef.current.takePictureAsync();

      if (photo && isFocusedRef.current && isMountedRef.current) {
        const captured: CapturedShot = { type: "photo", uri: photo.uri };
        setShot(captured);
        void prepareCapturedMedia(captured);
      }
    } catch (error) {
      console.log("erro ao capturar foto:", error);
    } finally {
      isCapturingPhotoRef.current = false;
    }
  }

  async function startRecording() {
    if (
      !isFocusedRef.current ||
      !isCameraReadyRef.current ||
      isCapturingPhotoRef.current ||
      isRecordingRef.current ||
      isStartingRecordingRef.current
    ) {
      return;
    }

    skipPhotoOnPressOutRef.current = true;
    isStartingRecordingRef.current = true;
    hasRequestedRecordingStopRef.current = false;
    shouldStopRecordingWhenReadyRef.current = false;

    try {
      await prepareCameraMode("video");

      if (!isFocusedRef.current || !cameraRef.current || shouldStopRecordingWhenReadyRef.current) {
        return;
      }

      isStartingRecordingRef.current = false;
      isRecordingRef.current = true;
      setRecordingState(true);
      recordingTimeout.current = setTimeout(requestStopRecording, MAX_VIDEO_DURATION_MS);

      const video = await cameraRef.current.recordAsync({
        maxDuration: MAX_VIDEO_DURATION_SECONDS
      });

      if (video && isFocusedRef.current && isMountedRef.current) {
        const captured: CapturedShot = { type: "video", uri: video.uri };
        setShot(captured);
        void prepareCapturedMedia(captured);
      }
    } catch (error) {
      console.log("erro ao gravar video:", error);
    } finally {
      clearRecordingTimeout();
      isRecordingRef.current = false;
      isStartingRecordingRef.current = false;
      hasRequestedRecordingStopRef.current = false;
      shouldStopRecordingWhenReadyRef.current = false;
      setRecordingState(false);
      resetCameraModeToPicture();
    }
  }

  function animateCaptureButtonPressIn() {
    Animated.spring(captureButtonScale, {
      speed: 50,
      toValue: 0.86,
      useNativeDriver: true
    }).start();
  }

  function animateCaptureButtonPressOut() {
    Animated.spring(captureButtonScale, {
      bounciness: 10,
      speed: 20,
      toValue: 1,
      useNativeDriver: true
    }).start();
  }

  function handlePressIn() {
    if (
      !isFocusedRef.current ||
      !isCameraReadyRef.current ||
      isCapturingPhotoRef.current ||
      isRecordingRef.current ||
      isStartingRecordingRef.current
    ) {
      return;
    }

    skipPhotoOnPressOutRef.current = false;
    clearHoldTimer();
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      void startRecording();
    }, HOLD_THRESHOLD_MS);
  }

  function handlePressOut() {
    clearHoldTimer();

    if (isRecordingRef.current || isStartingRecordingRef.current) {
      requestStopRecording();
      return;
    }

    if (skipPhotoOnPressOutRef.current) {
      skipPhotoOnPressOutRef.current = false;
      return;
    }

    void handleTakePhoto();
  }

  function updateLenses(available: readonly { deviceType: string }[]) {
    const next = available.map(({ deviceType }) => deviceType);
    // Same list again (the camera reports it on every start): keep the state, skip a render.
    setLenses((current) => (current.join() === next.join() ? current : next));
  }

  function selectLens(ultraWide: boolean) {
    if (ultraWide === isUltraWide) return;
    pinch.reset();
    setZoom(0);
    setIsUltraWide(ultraWide);
  }

  function handleFlipCamera() {
    if (isCapturingPhotoRef.current || isRecordingRef.current || isStartingRecordingRef.current) {
      return;
    }

    markCameraNotReady();
    pinch.reset();
    setZoom(0);
    setFacing((current) => (current === "back" ? "front" : "back"));
  }

  async function handleOpenGallery() {
    if (isCapturingPhotoRef.current || isRecordingRef.current || isStartingRecordingRef.current) {
      return;
    }

    try {
      const currentPermission = await ImagePicker.getMediaLibraryPermissionsAsync();
      const galleryPermission = currentPermission.granted
        ? currentPermission
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!galleryPermission.granted) {
        Alert.alert(
          t("camera.galleryPermissionTitle"),
          t("camera.galleryPermissionMessage"),
          galleryPermission.canAskAgain
            ? undefined
            : [
                { style: "cancel", text: t("camera.permissionCancel") },
                {
                  onPress: () => void Linking.openSettings().catch(() => undefined),
                  text: t("camera.openSettings")
                }
              ]
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: ["images", "videos"],
        quality: 1,
        selectionLimit: 1,
        videoMaxDuration: MAX_VIDEO_DURATION_SECONDS
      });

      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];

      if (!asset) {
        return;
      }

      const isVideoTooLong =
        asset.type === "video" &&
        asset.duration &&
        asset.duration > MAX_VIDEO_DURATION_SECONDS * 1000;

      if (isVideoTooLong) {
        Alert.alert(
          t("camera.videoTooLongTitle"),
          t("camera.videoTooLongMessage", { seconds: MAX_VIDEO_DURATION_SECONDS })
        );
        return;
      }

      const captured: CapturedShot = {
        type: asset.type === "video" ? "video" : "photo",
        uri: asset.uri
      };
      setShot(captured);
      void prepareCapturedMedia(captured);
    } catch (error) {
      console.log("erro ao abrir galeria:", error);
    }
  }

  function handleRetake() {
    if (isConfirmingRef.current) return;
    draft.clearMedia?.();
    setShot(null);
  }

  /**
   * Prepares media as soon as it enters the frame, preserving a song chosen beforehand, and
   * again each time the person zooms or moves the photo.
   */
  async function prepareCapturedMedia(captured: CapturedShot, adjust = NO_PHOTO_ADJUST) {
    if (adjust === NO_PHOTO_ADJUST && isConfirmingRef.current) return;

    const request = ++cropRequestRef.current;
    isConfirmingRef.current = true;
    setIsConfirming(true);

    try {
      const uri =
        captured.type === "photo"
          ? await cropPhotoToFrame(captured.uri, frame, adjust)
          : captured.uri;

      if (request === cropRequestRef.current) draft.setMedia({ type: captured.type, uri });
    } catch (error) {
      console.log("erro ao preparar a mídia:", error);
    } finally {
      if (request === cropRequestRef.current) {
        isConfirmingRef.current = false;
        if (isMountedRef.current) setIsConfirming(false);
      }
    }
  }

  function handlePhotoAdjust(adjust: PhotoAdjust) {
    if (!shot || shot.type !== "photo") return;
    setAdjustedUri(shot.uri);
    void prepareCapturedMedia(shot, adjust);
  }

  function handleContinue() {
    if (draft.song) {
      navigation.navigate("NewRecorda");
      return;
    }
    continueAfterSongRef.current = true;
    setIsMusicSheetOpen(true);
  }

  const canCapture = !needsPermission && isCameraReady;
  const showsLiveCamera = !needsPermission && !shot && isFocused;
  const canPickLens = facing === "back" && lenses.includes(ULTRA_WIDE_LENS);
  const selectedLens =
    facing !== "back"
      ? undefined
      : isUltraWide && canPickLens
        ? ULTRA_WIDE_LENS
        : lenses.includes(WIDE_LENS)
          ? WIDE_LENS
          : undefined;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID="camera-screen">
      {/* Same background as the Feed, which the camera slides in next to. */}
      <GlassBackground />
      <View style={styles.topBar}>
        <Pressable
          accessibilityLabel={t("camera.close")}
          accessibilityRole="button"
          hitSlop={4}
          onPress={() => navigation.goBack()}
          style={styles.topButton}
          testID="camera-back-button"
        >
          <Icon color={colors.neutrals[100]} size={28} source="close" />
        </Pressable>
        <AppText accessibilityRole="header" style={styles.title}>
          {t("camera.title")}
        </AppText>
        <Pressable
          accessibilityLabel={t("camera.memories")}
          accessibilityRole="button"
          hitSlop={4}
          onPress={() => showTab("profile")}
          style={styles.topButton}
          testID="camera-memories-button"
        >
          <Icon color={colors.neutrals[100]} size={24} source="view-grid-outline" />
        </Pressable>
      </View>

      {todayTheme ? (
        <CameraThemePill
          onRemove={() => {
            if (!draft.isThemeDeselected) draft.toggleThemeDeselected();
          }}
          onRestore={() => {
            if (draft.isThemeDeselected) draft.toggleThemeDeselected();
          }}
          removed={draft.isThemeDeselected}
          title={todayTheme.title}
        />
      ) : null}
      <View style={styles.cameraBody}>
        <Pressable
          accessibilityLabel={draft.song ? draft.song.title : t("camera.addMusic")}
          accessibilityRole="button"
          onPress={() => setIsMusicSheetOpen(true)}
          style={({ pressed }) => [styles.musicStrip, pressed && styles.pressed]}
          testID="camera-music-picker"
        >
          {draft.song?.coverUrl ? (
            <Image source={draft.song.coverUrl} style={styles.musicStripCover} />
          ) : (
            <View style={[styles.musicStripCover, styles.musicStripFallback]}>
              <Icon color={colors.primary[400]} size={20} source="music-note-plus" />
            </View>
          )}
          <View style={styles.musicStripCopy}>
            <AppText numberOfLines={1} style={styles.musicStripTitle}>
              {draft.song?.title ?? t("camera.addMusic")}
            </AppText>
            <AppText numberOfLines={1} style={styles.musicStripSubtitle}>
              {draft.song?.artistName ?? t("recordaMusic.search")}
            </AppText>
          </View>
          <Icon color={colors.neutrals[300]} size={20} source="chevron-right" />
        </Pressable>
        {/* Same rectangle as a post's media in the Feed: what is framed here is what is posted. */}
        <View
          {...(showsLiveCamera ? pinchHandlers : null)}
          style={[styles.frame, { borderRadius: frame.radius, height: frame.height }]}
          testID="camera-stage"
        >
          {needsPermission && !shot ? (
            <CameraPermissionPanel
              blocked={isPermissionBlocked}
              onNotNow={() => navigation.goBack()}
              onPrimary={() => void handlePermissionPrimary()}
            />
          ) : null}

          {showsLiveCamera ? (
            <CameraView
              ref={cameraRef}
              active={isFocused}
              facing={facing}
              flash={flash}
              key={`${facing}-${cameraMode}`}
              mirror={facing === "front"}
              mode={cameraMode}
              onAvailableLensesChanged={({ lenses: available }) => updateLenses(available)}
              selectedLens={selectedLens}
              onCameraReady={handleCameraReady}
              onMountError={markCameraNotReady}
              style={StyleSheet.absoluteFill}
              zoom={zoom}
            />
          ) : null}

          {shot ? (
            <CapturedMedia
              active={isFocused && isForeground}
              adjustable={
                shot.type === "photo"
                  ? {
                      frame: { height: frame.height, width: frame.width },
                      onAdjustEnd: handlePhotoAdjust
                    }
                  : undefined
              }
              shot={shot}
            />
          ) : null}

          {shot?.type === "photo" && adjustedUri !== shot.uri ? (
            <View pointerEvents="none" style={styles.adjustHint} testID="camera-adjust-hint">
              <Icon color={colors.neutrals[100]} size={14} source="gesture-pinch" />
              <AppText style={styles.adjustHintLabel}>{t("camera.adjustPhotoHint")}</AppText>
            </View>
          ) : null}

          {showsLiveCamera && canPickLens && !isRecording ? (
            <View style={styles.lenses} testID="camera-lens-picker">
              {[true, false].map((ultraWide) => {
                const label = t(ultraWide ? "camera.lensUltraWideShort" : "camera.lensWideShort");
                const selected = isUltraWide === ultraWide;
                return (
                  <Pressable
                    accessibilityLabel={t(ultraWide ? "camera.lensUltraWide" : "camera.lensWide")}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={label}
                    onPress={() => selectLens(ultraWide)}
                    style={[styles.lens, selected && styles.lensSelected]}
                  >
                    <AppText style={[styles.lensLabel, selected && styles.lensLabelSelected]}>
                      {label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {showsLiveCamera && cameraMode === "picture" ? (
            <Pressable
              accessibilityLabel={t(flash === "on" ? "camera.flashOn" : "camera.flashOff")}
              accessibilityRole="button"
              accessibilityState={{ selected: flash === "on" }}
              hitSlop={6}
              onPress={() => setFlash((current) => (current === "on" ? "off" : "on"))}
              style={styles.flash}
              testID="camera-flash-button"
            >
              <Icon
                color={colors.neutrals[100]}
                size={18}
                source={flash === "on" ? "flash" : "flash-off"}
              />
            </Pressable>
          ) : null}
        </View>

        {shot ? (
          <View style={styles.after}>
            <Pressable
              accessibilityRole="button"
              disabled={isConfirming}
              onPress={handleRetake}
              style={({ pressed }) => [styles.retake, pressed && styles.pressed]}
              testID="camera-retake-button"
            >
              <AppText style={styles.retakeLabel}>{t("camera.retake")}</AppText>
            </Pressable>
            <GlossButton
              busy={isConfirming}
              disabled={!draft.media}
              label={t("camera.continue")}
              onPress={handleContinue}
              style={styles.continue}
              testID="camera-continue-button"
            />
          </View>
        ) : (
          <View style={styles.controls}>
            <Pressable
              accessibilityLabel={t("camera.gallery")}
              accessibilityRole="button"
              disabled={isRecording}
              onPress={handleOpenGallery}
              style={({ pressed }) => [styles.side, pressed && styles.pressed]}
              testID="camera-gallery-button"
            >
              <Icon color={colors.neutrals[100]} size={24} source="image-outline" />
            </Pressable>

            <Pressable
              accessibilityLabel={t("camera.capture")}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canCapture }}
              disabled={needsPermission}
              onPressIn={() => {
                animateCaptureButtonPressIn();
                handlePressIn();
              }}
              onPressOut={() => {
                animateCaptureButtonPressOut();
                handlePressOut();
              }}
              testID="camera-capture-button"
            >
              <Animated.View
                style={[
                  styles.shutter,
                  !canCapture && styles.shutterDisabled,
                  { transform: [{ scale: captureButtonScale }] }
                ]}
              >
                <View
                  style={[
                    styles.shutterInner,
                    !canCapture && styles.shutterInnerDisabled,
                    isRecording && styles.shutterInnerRecording
                  ]}
                />
              </Animated.View>
            </Pressable>

            <Pressable
              accessibilityLabel={t("camera.flip")}
              accessibilityRole="button"
              disabled={isRecording || needsPermission}
              onPress={handleFlipCamera}
              style={({ pressed }) => [
                styles.side,
                (isRecording || needsPermission) && styles.sideDisabled,
                pressed && styles.pressed
              ]}
              testID="camera-flip-button"
            >
              <Icon color={colors.neutrals[100]} size={24} source="camera-flip-outline" />
            </Pressable>
          </View>
        )}
      </View>
      {isMusicSheetOpen ? (
        <MusicPickerSheet
          onClose={() => {
            continueAfterSongRef.current = false;
            setIsMusicSheetOpen(false);
          }}
          onSelect={(selectedSong) => {
            draft.setSong(selectedSong);
            setIsMusicSheetOpen(false);
            if (continueAfterSongRef.current) {
              continueAfterSongRef.current = false;
              navigation.navigate("NewRecorda");
            }
          }}
          open
          selectedSong={draft.song}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  after: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 16,
    paddingTop: 24
  },
  cameraBody: {
    flex: 1
  },
  continue: {
    flex: 1
  },
  controls: {
    alignItems: "center",
    flexDirection: "row",
    gap: 33,
    justifyContent: "center",
    paddingTop: 24
  },
  flash: {
    alignItems: "center",
    backgroundColor: withOpacity(baseColors.black, 0.4),
    borderRadius: 19.5,
    height: 39,
    justifyContent: "center",
    position: "absolute",
    right: 22,
    top: 18,
    width: 39
  },
  adjustHint: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: withOpacity("#000000", 0.5),
    borderRadius: 999,
    bottom: 14,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    position: "absolute"
  },
  adjustHintLabel: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12
  },
  frame: {
    backgroundColor: colors.neutrals[900],
    borderColor: withOpacity("#CAFFF1", 0.14),
    borderWidth: 1,
    marginHorizontal: 16,
    overflow: "hidden"
  },
  lens: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44
  },
  lensLabel: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13,
    // Stays readable over a bright scene.
    textShadowColor: withOpacity(baseColors.black, 0.8),
    textShadowOffset: { height: 0, width: 0 },
    textShadowRadius: 3
  },
  lensLabelSelected: {
    color: colors.warning[300]
  },
  lensSelected: {
    backgroundColor: withOpacity(baseColors.black, 0.6)
  },
  lenses: {
    alignSelf: "center",
    backgroundColor: withOpacity(baseColors.black, 0.4),
    borderRadius: 26,
    bottom: 14,
    flexDirection: "row",
    gap: 6,
    padding: 4,
    position: "absolute"
  },
  musicStrip: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    height: 54,
    marginHorizontal: 16,
    paddingBottom: 8,
    paddingHorizontal: 4
  },
  musicStripCopy: {
    flex: 1,
    minWidth: 0
  },
  musicStripCover: {
    borderRadius: 18,
    height: 36,
    width: 36
  },
  musicStripFallback: {
    alignItems: "center",
    backgroundColor: withOpacity(colors.primary[500], 0.12),
    borderColor: withOpacity(colors.primary[400], 0.28),
    borderWidth: 1,
    justifyContent: "center"
  },
  musicStripSubtitle: {
    color: colors.neutrals[300],
    fontSize: 11,
    marginTop: 2
  },
  musicStripTitle: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13
  },
  pressed: {
    transform: [{ scale: 0.96 }]
  },
  retake: {
    alignItems: "center",
    backgroundColor: colors.neutrals[800],
    borderRadius: 27,
    height: 54,
    justifyContent: "center",
    width: 121
  },
  retakeLabel: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.bold,
    fontSize: 16,
    letterSpacing: -0.16
  },
  screen: {
    backgroundColor: VIGNETTE_BASE_COLOR,
    flex: 1
  },
  shutter: {
    alignItems: "center",
    borderColor: colors.primary[500],
    borderRadius: 42,
    borderWidth: 5,
    height: 84,
    justifyContent: "center",
    width: 84
  },
  shutterDisabled: {
    borderColor: "#2A2A2A"
  },
  shutterInner: {
    backgroundColor: baseColors.white,
    borderRadius: 32.5,
    height: 65,
    width: 65
  },
  shutterInnerDisabled: {
    backgroundColor: "#3A3A3A"
  },
  shutterInnerRecording: {
    backgroundColor: "#ff3b30",
    borderRadius: 12,
    height: 32,
    width: 32
  },
  side: {
    alignItems: "center",
    backgroundColor: "#1C1C1C",
    borderRadius: 27,
    height: 54,
    justifyContent: "center",
    width: 54
  },
  sideDisabled: {
    opacity: 0.5
  },
  title: {
    color: colors.neutrals[100],
    flex: 1,
    fontFamily: fontFamily.primary.bold,
    fontSize: 17,
    textAlign: "center"
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    height: SCREEN_TOP_BAR_HEIGHT,
    paddingHorizontal: 8
  },
  topButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44
  }
});
