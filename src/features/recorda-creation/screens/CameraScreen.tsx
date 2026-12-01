import { useFocusEffect, useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { CameraMode } from "expo-camera";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Animated,
  Linking,
  PanResponder,
  Pressable,
  StyleSheet,
  TextInput,
  View
} from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, GlassBackground } from "@/components/ui";
import { useBottomTabNavigation } from "@/features/feed/navigation/useBottomTabNavigation";
import { usePublishRecorda } from "@/features/recorda-publish";
import { useAppForeground } from "@/hooks/useAppForeground";
import { SCREEN_TOP_BAR_HEIGHT, useMediaFrame } from "@/hooks/useAppLayout";
import { baseColors, colors, fontFamily, withOpacity } from "@/theme";

import { CameraPermissionPanel } from "../components/CameraPermissionPanel";
import { CapturedMedia, type CapturedShot } from "../components/CapturedMedia";
import { GlossButton } from "../components/GlossButton";
import { MusicPickerSheet } from "../components/MusicPickerSheet";
import { useRecordaDraft } from "../context/RecordaDraftContext";
import { cropPhotoToFrame } from "../utils/cropToFrame";
import { PinchZoomTracker } from "../utils/pinchZoom";
import { toPublishRecordaDraft } from "../utils/toPublishRecordaDraft";

const HOLD_THRESHOLD_MS = 300;
const MAX_VIDEO_DURATION_SECONDS = 60;
const MAX_VIDEO_DURATION_MS = MAX_VIDEO_DURATION_SECONDS * 1000;
const MAX_ZOOM = 0.5;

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
  const draft = useRecordaDraft();
  const publishFlow = usePublishRecorda();
  const handledSuccessRef = useRef(false);
  const showTab = useBottomTabNavigation();
  const frame = useMediaFrame();
  const insets = useSafeAreaInsets();
  const [cameraMode, setCameraMode] = useState<CameraMode>("picture");
  const [isRecording, setIsRecording] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const isFocused = useIsFocused();
  const cameraRef = useRef<CameraView>(null);
  const [zoom, setZoom] = useState(0);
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
    if (publishFlow.status !== "success" || handledSuccessRef.current) return;
    handledSuccessRef.current = true;
    draft.reset();
    navigation.navigate(
      "Main",
      { screen: "FeedTab", params: { screen: "Feed", pop: true } },
      { pop: true }
    );
  }, [draft, navigation, publishFlow.status]);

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

  /** Prepares media as soon as it enters the frame, preserving a song chosen beforehand. */
  async function prepareCapturedMedia(captured: CapturedShot) {
    if (isConfirmingRef.current) return;

    isConfirmingRef.current = true;
    setIsConfirming(true);

    try {
      const uri =
        captured.type === "photo"
          ? await cropPhotoToFrame(captured.uri, frame.width / frame.height)
          : captured.uri;

      draft.setMedia({ type: captured.type, uri });
    } catch (error) {
      console.log("erro ao preparar a mídia:", error);
    } finally {
      isConfirmingRef.current = false;

      if (isMountedRef.current) {
        setIsConfirming(false);
      }
    }
  }

  async function handlePublish() {
    const publishDraft = toPublishRecordaDraft(draft);
    if (!publishDraft) return;

    if (publishFlow.status === "error") await publishFlow.retry(publishDraft);
    else await publishFlow.publish(publishDraft);
  }

  const canCapture = !needsPermission && isCameraReady;
  const showsLiveCamera = !needsPermission && !shot && isFocused;
  const isPublishing = publishFlow.status === "uploading" || publishFlow.status === "creating";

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
          {...pinchHandlers}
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
              onCameraReady={handleCameraReady}
              onMountError={markCameraNotReady}
              style={StyleSheet.absoluteFill}
              zoom={zoom}
            />
          ) : null}

          {shot ? <CapturedMedia active={isFocused && isForeground} shot={shot} /> : null}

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
          <View style={styles.editor}>
            <TextInput
              accessibilityLabel={t("recordaDetails.descriptionLabel")}
              maxLength={2200}
              multiline
              onChangeText={draft.setDescription}
              placeholder={t("recordaDetails.descriptionPlaceholder")}
              placeholderTextColor={colors.neutrals[400]}
              style={styles.description}
              testID="camera-description-input"
              value={draft.description}
            />
            <View style={styles.after}>
              <Pressable
                accessibilityRole="button"
                disabled={isConfirming || isPublishing}
                onPress={handleRetake}
                style={({ pressed }) => [styles.retake, pressed && styles.pressed]}
                testID="camera-retake-button"
              >
                <AppText style={styles.retakeLabel}>{t("camera.retake")}</AppText>
              </Pressable>
              {/* The song is picked in the strip above the frame; publishing needs one. */}
              {draft.song ? (
                <GlossButton
                  busy={isConfirming || isPublishing}
                  disabled={!draft.media || isConfirming}
                  label={
                    publishFlow.status === "uploading"
                      ? t("recordaDetails.publishUploading")
                      : publishFlow.status === "creating"
                        ? t("recordaDetails.publishCreating")
                        : publishFlow.status === "error"
                          ? t("recordaDetails.publishRetry")
                          : t("recordaDetails.publish")
                  }
                  onPress={() => void handlePublish()}
                  style={styles.publish}
                  testID="camera-publish-button"
                />
              ) : null}
            </View>
            {publishFlow.error ? (
              <AppText accessibilityLiveRegion="polite" style={styles.publishError}>
                {t(`recordaDetails.publishError.${publishFlow.error.step}`)}
              </AppText>
            ) : null}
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
          onClose={() => setIsMusicSheetOpen(false)}
          onSelect={(selectedSong) => {
            draft.setSong(selectedSong);
            setIsMusicSheetOpen(false);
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
    paddingTop: 10
  },
  cameraBody: {
    flex: 1
  },
  controls: {
    alignItems: "center",
    flexDirection: "row",
    gap: 33,
    justifyContent: "center",
    paddingTop: 24
  },
  description: {
    backgroundColor: withOpacity(colors.neutrals[800], 0.8),
    borderColor: withOpacity(colors.primary[400], 0.16),
    borderRadius: 14,
    borderWidth: 1,
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 10,
    textAlignVertical: "top"
  },
  editor: {
    marginHorizontal: 16,
    paddingTop: 18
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
  frame: {
    backgroundColor: colors.neutrals[900],
    borderColor: withOpacity("#CAFFF1", 0.14),
    borderWidth: 1,
    marginHorizontal: 16,
    overflow: "hidden"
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
  publish: {
    flex: 1
  },
  publishError: {
    color: colors.error[200],
    fontSize: 12,
    paddingTop: 6,
    textAlign: "center"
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
    backgroundColor: "#101A17",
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
