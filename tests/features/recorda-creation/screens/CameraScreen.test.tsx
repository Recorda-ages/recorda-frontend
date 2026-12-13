import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as ExpoCamera from "expo-camera";
import * as ExpoImagePicker from "expo-image-picker";
import * as ExpoImageManipulator from "expo-image-manipulator";
import * as ExpoVideo from "expo-video";
import { Alert, AppState, type AppStateStatus, Linking } from "react-native";

import { CameraScreen } from "@/features/recorda-creation/screens/CameraScreen";
import "@/i18n";

import type * as ExpoCameraMock from "../../../mocks/expoCamera";
import type * as ExpoImageManipulatorMock from "../../../mocks/expoImageManipulator";
import type * as ExpoImagePickerMock from "../../../mocks/expoImagePicker";
import type * as ExpoVideoMock from "../../../mocks/expoVideo";

const expoCameraMock = ExpoCamera as unknown as typeof ExpoCameraMock;
const expoImagePickerMock = ExpoImagePicker as unknown as typeof ExpoImagePickerMock;
const imageManipulatorMock = ExpoImageManipulator as unknown as typeof ExpoImageManipulatorMock;
const videoMock = ExpoVideo as unknown as typeof ExpoVideoMock;

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockSetMedia = jest.fn();
let mockIsFocused = true;
let mockDraftMedia: { type: "photo"; uri: string } | null = null;
let mockDraftSong: { title: string } | null = null;
let mockThemeDeselected = false;
const mockToggleTheme = jest.fn();
let mockTodayTheme: { day: string; theme_id: string; title: string } | null = null;

jest.mock("@/features/daily-theme", () => ({
  ...jest.requireActual("@/features/daily-theme"),
  useTodayTheme: () => ({ data: mockTodayTheme })
}));

jest.mock("@/features/recorda-creation/context/RecordaDraftContext", () => ({
  useRecordaDraft: () => ({
    clearMedia: jest.fn(),
    description: "",
    isThemeDeselected: mockThemeDeselected,
    media: mockDraftMedia,
    reset: jest.fn(),
    setDescription: jest.fn(),
    setMedia: mockSetMedia,
    setSong: jest.fn(),
    song: mockDraftSong,
    toggleThemeDeselected: mockToggleTheme
  })
}));

jest.mock("@/features/recorda-creation/components/MusicPickerSheet", () => ({
  MusicPickerSheet: ({ onSelect }: { onSelect: (song: unknown) => void }) => {
    const { Pressable, Text } = jest.requireActual("react-native");
    return (
      <Pressable onPress={() => onSelect({ title: "Dreams" })} testID="mock-music-sheet">
        <Text>Pick a song</Text>
      </Pressable>
    );
  }
}));

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  const React = jest.requireActual("react");

  return {
    ...actual,
    useFocusEffect: (effect: () => undefined | (() => void)) => {
      React.useEffect(effect, [effect]);
    },
    useIsFocused: () => mockIsFocused,
    useNavigation: () => ({
      goBack: mockGoBack,
      navigate: mockNavigate
    })
  };
});

async function renderCamera() {
  const result = render(<CameraScreen />);

  await act(async () => undefined);

  return result;
}

/** A capture or pick shows up in the frame, ready to be kept, instead of leaving the screen. */
function expectShot(type: "photo" | "video", uri: string) {
  if (type === "photo") {
    expect(screen.getByTestId("camera-shot-photo")).toHaveProp("source", { uri });
  } else {
    expect(videoMock.mockUseVideoPlayer).toHaveBeenLastCalledWith(uri, expect.any(Function));
  }
  expect(screen.getByTestId("camera-music-picker")).toBeTruthy();
  expect(mockNavigate).not.toHaveBeenCalled();
}

async function startLongPressRecording() {
  const captureButton = screen.getByTestId("camera-capture-button");

  fireEvent(captureButton, "pressIn");

  await act(async () => {
    jest.advanceTimersByTime(300);
  });

  await waitFor(() => {
    expect(expoCameraMock.mockRecordAsync).toHaveBeenCalledWith({
      maxDuration: 60
    });
  });

  return captureButton;
}

describe("CameraScreen", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    mockGoBack.mockClear();
    mockNavigate.mockClear();
    mockSetMedia.mockClear();
    mockIsFocused = true;
    mockDraftMedia = null;
    mockDraftSong = null;
    mockThemeDeselected = false;
    mockToggleTheme.mockClear();
    mockTodayTheme = null;
    imageManipulatorMock.resetImageManipulatorMock();
    videoMock.resetVideoMock();
    expoCameraMock.resetCameraMock();
    expoImagePickerMock.resetImagePickerMock();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it("shows the camera viewfinder in picture mode once permissions are granted", async () => {
    await renderCamera();

    expect(screen.getByTestId("mock-camera-view")).toBeTruthy();
    expect(screen.getByTestId("camera-capture-button")).toBeTruthy();
    expect(expoCameraMock.mockCameraViewState.latestProps?.active).toBe(true);
    expect(expoCameraMock.mockCameraViewState.latestProps?.mode).toBe("picture");
  });

  it("renders nothing while permissions are still loading", () => {
    jest.spyOn(ExpoCamera, "useCameraPermissions").mockReturnValue([null, jest.fn(), jest.fn()]);

    render(<CameraScreen />);

    expect(screen.queryByTestId("mock-camera-view")).toBeNull();
  });

  it("shows a permission request when camera access is not granted", () => {
    const deniedPermission = {
      canAskAgain: true,
      expires: "never" as const,
      granted: false,
      status: "denied" as ExpoCamera.PermissionStatus
    };
    const requestCameraPermission = jest.fn().mockResolvedValue(deniedPermission);

    jest
      .spyOn(ExpoCamera, "useCameraPermissions")
      .mockReturnValue([deniedPermission, requestCameraPermission, jest.fn()]);

    render(<CameraScreen />);

    expect(screen.getByTestId("camera-permission")).toBeTruthy();
    expect(screen.getByRole("header", { name: "Grave o momento e a trilha" })).toBeTruthy();
    expect(
      screen.getByText(
        "O Recorda usa a câmera para registrar o momento e o microfone para o áudio do vídeo."
      )
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Permitir acesso" })).toBeTruthy();
  });

  it("goes back from the permission request with Agora não", () => {
    const deniedPermission = {
      canAskAgain: true,
      expires: "never" as const,
      granted: false,
      status: "denied" as ExpoCamera.PermissionStatus
    };
    jest
      .spyOn(ExpoCamera, "useCameraPermissions")
      .mockReturnValue([deniedPermission, jest.fn(), jest.fn()]);

    render(<CameraScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Agora não" }));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it("only asks for the permission that is still missing", async () => {
    const deniedPermission = {
      canAskAgain: true,
      expires: "never" as const,
      granted: false,
      status: "denied" as ExpoCamera.PermissionStatus
    };
    const requestCameraPermission = jest.fn().mockResolvedValue(deniedPermission);
    const requestMicrophonePermission = jest.fn();
    jest
      .spyOn(ExpoCamera, "useCameraPermissions")
      .mockReturnValue([deniedPermission, requestCameraPermission, jest.fn()]);
    jest
      .spyOn(ExpoCamera, "useMicrophonePermissions")
      .mockReturnValue([
        { ...deniedPermission, granted: true, status: "granted" as ExpoCamera.PermissionStatus },
        requestMicrophonePermission,
        jest.fn()
      ]);

    render(<CameraScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Permitir acesso" }));

    await waitFor(() => expect(requestCameraPermission).toHaveBeenCalledTimes(1));
    expect(requestMicrophonePermission).not.toHaveBeenCalled();
  });

  it("sends a permission denied for good to the system settings", async () => {
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    const blockedPermission = {
      canAskAgain: false,
      expires: "never" as const,
      granted: false,
      status: "denied" as ExpoCamera.PermissionStatus
    };
    const requestCameraPermission = jest.fn();
    jest
      .spyOn(ExpoCamera, "useCameraPermissions")
      .mockReturnValue([blockedPermission, requestCameraPermission, jest.fn()]);

    render(<CameraScreen />);

    expect(screen.getByRole("header", { name: "Acesso à câmera bloqueado" })).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Abrir Ajustes" }));

    await waitFor(() => expect(openSettings).toHaveBeenCalledTimes(1));
    expect(requestCameraPermission).not.toHaveBeenCalled();
  });

  it("reads the permissions again when the app comes back from the settings", async () => {
    let appStateListener: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      appStateListener = listener;
      return { remove: () => undefined };
    });
    const blockedPermission = {
      canAskAgain: false,
      expires: "never" as const,
      granted: false,
      status: "denied" as ExpoCamera.PermissionStatus
    };
    const getCameraPermission = jest.fn().mockResolvedValue(blockedPermission);
    jest
      .spyOn(ExpoCamera, "useCameraPermissions")
      .mockReturnValue([blockedPermission, jest.fn(), getCameraPermission]);

    render(<CameraScreen />);
    getCameraPermission.mockClear();

    act(() => appStateListener?.("background"));
    act(() => appStateListener?.("active"));

    await waitFor(() => expect(getCameraPermission).toHaveBeenCalledTimes(1));
  });

  it("requests camera and microphone access when the permission button is pressed", async () => {
    const deniedPermission = {
      canAskAgain: true,
      expires: "never" as const,
      granted: false,
      status: "denied" as ExpoCamera.PermissionStatus
    };
    const requestCameraPermission = jest.fn().mockResolvedValue(deniedPermission);
    const requestMicrophonePermission = jest.fn().mockResolvedValue(deniedPermission);

    jest
      .spyOn(ExpoCamera, "useCameraPermissions")
      .mockReturnValue([deniedPermission, requestCameraPermission, jest.fn()]);
    jest
      .spyOn(ExpoCamera, "useMicrophonePermissions")
      .mockReturnValue([deniedPermission, requestMicrophonePermission, jest.fn()]);

    render(<CameraScreen />);

    fireEvent.press(screen.getByText("Permitir acesso"));

    await waitFor(() => {
      expect(requestCameraPermission).toHaveBeenCalledTimes(1);
      expect(requestMicrophonePermission).toHaveBeenCalledTimes(1);
    });
  });

  it("does not mount the native camera while the screen is not focused", async () => {
    mockIsFocused = false;

    await renderCamera();

    expect(screen.queryByTestId("mock-camera-view")).toBeNull();
  });

  it("navigates back when the back button is pressed", async () => {
    await renderCamera();

    fireEvent.press(screen.getByTestId("camera-back-button"));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it("takes one photo on a quick tap and shows it in the frame", async () => {
    await renderCamera();

    const captureButton = screen.getByTestId("camera-capture-button");

    fireEvent(captureButton, "pressIn");
    fireEvent(captureButton, "pressOut");

    await waitFor(() => {
      expect(expoCameraMock.mockTakePictureAsync).toHaveBeenCalledTimes(1);
      expectShot("photo", "file://mock-photo.jpg");
    });
    expect(expoCameraMock.mockRecordAsync).not.toHaveBeenCalled();
    expect(expoCameraMock.mockCameraViewState.latestProps?.mode).toBe("picture");
  });

  it("records a video on long press, stops on release, and does not take a photo", async () => {
    jest.useFakeTimers();
    await renderCamera();

    const captureButton = await startLongPressRecording();

    expect(expoCameraMock.mockCameraViewState.latestProps?.mode).toBe("video");

    fireEvent(captureButton, "pressOut");

    await waitFor(() => {
      expect(expoCameraMock.mockStopRecording).toHaveBeenCalledTimes(1);
      expectShot("video", "file://mock-video.mp4");
    });
    expect(expoCameraMock.mockTakePictureAsync).not.toHaveBeenCalled();

    // Back to the live camera, it is ready for photos again.
    fireEvent.press(screen.getByRole("button", { name: "Refazer" }));
    await waitFor(() => {
      expect(expoCameraMock.mockCameraViewState.latestProps?.mode).toBe("picture");
    });
  });

  it("stops recording at 60 seconds without issuing duplicate stops", async () => {
    jest.useFakeTimers();
    await renderCamera();

    const captureButton = await startLongPressRecording();

    await act(async () => {
      jest.advanceTimersByTime(60000);
    });

    await waitFor(() => {
      expect(expoCameraMock.mockStopRecording).toHaveBeenCalledTimes(1);
    });

    fireEvent(captureButton, "pressOut");

    expect(expoCameraMock.mockStopRecording).toHaveBeenCalledTimes(1);
    expect(expoCameraMock.mockTakePictureAsync).not.toHaveBeenCalled();
  });

  it("recovers after a photo capture error and allows a later photo", async () => {
    jest.spyOn(console, "log").mockImplementation(() => undefined);
    expoCameraMock.mockTakePictureAsync.mockRejectedValueOnce(new Error("photo failed"));
    await renderCamera();

    const captureButton = screen.getByTestId("camera-capture-button");

    fireEvent(captureButton, "pressIn");
    fireEvent(captureButton, "pressOut");

    await waitFor(() => {
      expect(expoCameraMock.mockTakePictureAsync).toHaveBeenCalledTimes(1);
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    fireEvent(captureButton, "pressIn");
    fireEvent(captureButton, "pressOut");

    await waitFor(() => {
      expectShot("photo", "file://mock-photo.jpg");
    });
  });

  it("recovers after a recording error and allows a later recording", async () => {
    jest.useFakeTimers();
    jest.spyOn(console, "log").mockImplementation(() => undefined);
    expoCameraMock.mockRecordAsync.mockRejectedValueOnce(new Error("recording failed"));
    await renderCamera();

    await startLongPressRecording();

    await waitFor(() => {
      expect(expoCameraMock.mockCameraViewState.latestProps?.mode).toBe("picture");
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    const captureButton = await startLongPressRecording();
    fireEvent(captureButton, "pressOut");

    await waitFor(() => {
      expectShot("video", "file://mock-video.mp4");
    });
  });

  it("flips the camera and keeps the camera ready for later captures", async () => {
    await renderCamera();

    fireEvent.press(screen.getByTestId("camera-flip-button"));

    await waitFor(() => {
      expect(expoCameraMock.mockCameraViewState.latestProps?.facing).toBe("front");
    });

    fireEvent(screen.getByTestId("camera-capture-button"), "pressIn");
    fireEvent(screen.getByTestId("camera-capture-button"), "pressOut");

    await waitFor(() => {
      expect(expoCameraMock.mockTakePictureAsync).toHaveBeenCalledTimes(1);
    });
  });

  it("mirrors the captured photo only with the front camera", async () => {
    await renderCamera();
    expect(expoCameraMock.mockCameraViewState.latestProps?.mirror).toBe(false);

    fireEvent.press(screen.getByTestId("camera-flip-button"));

    await waitFor(() => {
      expect(expoCameraMock.mockCameraViewState.latestProps?.facing).toBe("front");
    });
    expect(expoCameraMock.mockCameraViewState.latestProps?.mirror).toBe(true);
  });

  it("starts unzoomed and handles two-finger gestures on the camera stage", async () => {
    await renderCamera();

    expect(expoCameraMock.mockCameraViewState.latestProps?.zoom).toBe(0);
    expect(screen.getByTestId("camera-stage").props.onMoveShouldSetResponderCapture).toBeDefined();
  });

  it("does not open the gallery picker when gallery permission is denied", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const deniedPermission = {
      canAskAgain: false,
      granted: false,
      status: "denied" as const
    };

    expoImagePickerMock.mockGetMediaLibraryPermissionsAsync.mockResolvedValue(deniedPermission);
    expoImagePickerMock.mockRequestMediaLibraryPermissionsAsync.mockResolvedValue(deniedPermission);
    await renderCamera();

    fireEvent.press(screen.getByTestId("camera-gallery-button"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Permissão necessária",
        "Permita acesso à galeria para escolher uma mídia.",
        [
          expect.objectContaining({ style: "cancel", text: "Cancelar" }),
          expect.objectContaining({ text: "Abrir Ajustes" })
        ]
      );
    });
    expect(expoImagePickerMock.mockLaunchImageLibraryAsync).not.toHaveBeenCalled();
  });

  it("opens the picker for a single media item and does nothing when canceled", async () => {
    await renderCamera();

    fireEvent.press(screen.getByTestId("camera-gallery-button"));

    await waitFor(() => {
      expect(expoImagePickerMock.mockLaunchImageLibraryAsync).toHaveBeenCalledWith({
        allowsMultipleSelection: false,
        mediaTypes: ["images", "videos"],
        quality: 1,
        selectionLimit: 1,
        videoMaxDuration: 60
      });
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("shows a photo picked from the gallery in the frame", async () => {
    expoImagePickerMock.mockLaunchImageLibraryAsync.mockResolvedValue({
      assets: [
        {
          duration: null,
          height: 100,
          type: "image",
          uri: "file://gallery-photo.jpg",
          width: 100
        }
      ],
      canceled: false
    });
    await renderCamera();

    fireEvent.press(screen.getByTestId("camera-gallery-button"));

    await waitFor(() => {
      expectShot("photo", "file://gallery-photo.jpg");
    });
  });

  it("does not navigate when the gallery picker fails", async () => {
    jest.spyOn(console, "log").mockImplementation(() => undefined);
    expoImagePickerMock.mockLaunchImageLibraryAsync.mockRejectedValueOnce(
      new Error("picker failed")
    );
    await renderCamera();

    fireEvent.press(screen.getByTestId("camera-gallery-button"));

    await waitFor(() => {
      expect(console.log).toHaveBeenCalledWith("erro ao abrir galeria:", expect.any(Error));
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("rejects a video picked from the gallery that is longer than 60 seconds", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);

    expoImagePickerMock.mockLaunchImageLibraryAsync.mockResolvedValue({
      assets: [
        {
          duration: 90000,
          height: 100,
          type: "video",
          uri: "file://gallery-video.mp4",
          width: 100
        }
      ],
      canceled: false
    });
    await renderCamera();

    fireEvent.press(screen.getByTestId("camera-gallery-button"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Vídeo muito longo",
        "Escolha um vídeo de até 60 segundos."
      );
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  async function takePhoto() {
    await renderCamera();
    const captureButton = screen.getByTestId("camera-capture-button");
    fireEvent(captureButton, "pressIn");
    fireEvent(captureButton, "pressOut");
    await screen.findByTestId("camera-shot-photo");
  }

  it("crops and stores a photo immediately without navigating", async () => {
    await takePhoto();

    await waitFor(() => expect(mockSetMedia).toHaveBeenCalled());
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(imageManipulatorMock.mockManipulate).toHaveBeenCalledWith("file://mock-photo.jpg");
    // What the frame showed of the 3000x4000 mock photo: centered, one side kept whole.
    const crop = imageManipulatorMock.mockCrop.mock.calls[0][0];
    expect(crop.width === 3000 || crop.height === 4000).toBe(true);
    expect(crop.originX).toBe(Math.round((3000 - crop.width) / 2));
    expect(crop.originY).toBe(Math.round((4000 - crop.height) / 2));
    expect(imageManipulatorMock.mockSaveAsync).toHaveBeenCalledWith({
      compress: 0.95,
      format: "jpeg"
    });
    expect(mockSetMedia).toHaveBeenCalledWith({ type: "photo", uri: "file://compressed.jpg" });
  });

  /** A responder event with these finger positions, as PanResponder reads it. */
  function touchEvent(points: readonly (readonly [number, number])[], timestamp: number) {
    const touches = points.map(([pageX, pageY], identifier) => ({ identifier, pageX, pageY }));
    return {
      nativeEvent: { changedTouches: touches, touches },
      touchHistory: {
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: timestamp,
        numberActiveTouches: touches.length,
        touchBank: touches.map(({ pageX, pageY }) => ({
          currentPageX: pageX,
          currentPageY: pageY,
          currentTimeStamp: timestamp,
          previousPageX: pageX,
          previousPageY: pageY,
          previousTimeStamp: timestamp,
          startPageX: pageX,
          startPageY: pageY,
          startTimeStamp: timestamp,
          touchActive: true
        }))
      }
    };
  }

  it("lets the person pinch the photo and posts the zoomed part", async () => {
    await takePhoto();
    await waitFor(() => expect(mockSetMedia).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId("camera-adjust-hint")).toBeTruthy();

    fireEvent(screen.getByTestId("camera-shot-photo"), "load", {
      nativeEvent: { source: { height: 4000, width: 3000 } }
    });
    const stage = screen.getByTestId("camera-shot-adjust");
    fireEvent(
      stage,
      "responderGrant",
      touchEvent(
        [
          [100, 200],
          [200, 200]
        ],
        1
      )
    );
    fireEvent(
      stage,
      "responderMove",
      touchEvent(
        [
          [50, 200],
          [250, 200]
        ],
        2
      )
    );
    await act(async () => {
      fireEvent(stage, "responderRelease", touchEvent([], 3));
    });

    await waitFor(() => expect(mockSetMedia).toHaveBeenCalledTimes(2));
    // Twice the spread is a 2x zoom: half of what the first, centered crop kept.
    const [first, zoomed] = imageManipulatorMock.mockCrop.mock.calls.map(([rect]) => rect);
    expect(zoomed.width).toBeCloseTo(first.width / 2, -1);
    expect(zoomed.originX).toBeGreaterThan(first.originX);
    expect(screen.queryByTestId("camera-adjust-hint")).toBeNull();
  });

  it("keeps a video as recorded, without processing it", async () => {
    jest.useFakeTimers();
    await renderCamera();
    const captureButton = await startLongPressRecording();
    fireEvent(captureButton, "pressOut");
    await waitFor(() => expectShot("video", "file://mock-video.mp4"));
    jest.useRealTimers();

    await waitFor(() => expect(mockSetMedia).toHaveBeenCalled());
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(imageManipulatorMock.mockManipulate).not.toHaveBeenCalled();
    expect(mockSetMedia).toHaveBeenCalledWith({ type: "video", uri: "file://mock-video.mp4" });
  });

  it("does not store the photo twice while it is being processed", async () => {
    let finishSave: (value: { uri: string }) => void = () => undefined;
    imageManipulatorMock.mockSaveAsync.mockImplementationOnce(
      () => new Promise((resolve) => (finishSave = resolve))
    );
    await takePhoto();

    await waitFor(() => expect(imageManipulatorMock.mockSaveAsync).toHaveBeenCalled());
    await act(async () => finishSave({ uri: "file://compressed.jpg" }));

    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockSetMedia).toHaveBeenCalledTimes(1);
  });

  it("goes back to the live camera with Refazer", async () => {
    await takePhoto();

    fireEvent.press(screen.getByRole("button", { name: "Refazer" }));

    expect(screen.queryByTestId("camera-shot-photo")).toBeNull();
    expect(screen.getByTestId("mock-camera-view")).toBeTruthy();
    expect(screen.getByTestId("camera-capture-button")).toBeTruthy();
  });

  it("continues to the New Recorda review once the shot has a song", async () => {
    mockDraftSong = { title: "Dreams" };
    await takePhoto();
    mockDraftMedia = { type: "photo", uri: "file://compressed.jpg" };
    screen.rerender(<CameraScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Continuar" }));

    expect(mockNavigate).toHaveBeenCalledWith("NewRecorda");
  });

  it("asks for the song first when continuing without one, then goes on", async () => {
    await takePhoto();
    mockDraftMedia = { type: "photo", uri: "file://compressed.jpg" };
    screen.rerender(<CameraScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Continuar" }));
    expect(mockNavigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("mock-music-sheet"));

    expect(mockNavigate).toHaveBeenCalledWith("NewRecorda");
  });

  it("opens the profile from the memories shortcut", async () => {
    await renderCamera();

    fireEvent.press(screen.getByRole("button", { name: "Suas memórias" }));

    expect(mockNavigate).toHaveBeenCalledWith(
      "Main",
      { screen: "ProfileTab", params: { screen: "Profile", pop: true } },
      { pop: true }
    );
  });

  it("opens on the 1x lens and switches to 0,5x and back on iPhones with an ultra-wide", async () => {
    expoCameraMock.mockGetAvailableLensesAsync.mockResolvedValue([
      { deviceType: "AVCaptureDeviceTypeBuiltInWideAngleCamera" },
      { deviceType: "AVCaptureDeviceTypeBuiltInUltraWideCamera" }
    ]);
    await renderCamera();

    await waitFor(() =>
      expect(expoCameraMock.mockCameraViewState.latestProps?.selectedLens).toBe(
        "AVCaptureDeviceTypeBuiltInWideAngleCamera"
      )
    );
    fireEvent.press(screen.getByRole("button", { name: "Lente ultra-angular, 0,5x" }));
    expect(expoCameraMock.mockCameraViewState.latestProps?.selectedLens).toBe(
      "AVCaptureDeviceTypeBuiltInUltraWideCamera"
    );
    fireEvent.press(screen.getByRole("button", { name: "Lente principal, 1x" }));
    expect(expoCameraMock.mockCameraViewState.latestProps?.selectedLens).toBe(
      "AVCaptureDeviceTypeBuiltInWideAngleCamera"
    );
  });

  it("shows no lens picker when the device has no ultra-wide", async () => {
    await renderCamera();

    expect(screen.queryByTestId("camera-lens-picker")).toBeNull();
  });

  it("toggles the flash for photos", async () => {
    await renderCamera();
    expect(expoCameraMock.mockCameraViewState.latestProps).toMatchObject({ flash: "off" });

    fireEvent.press(screen.getByRole("button", { name: "Flash desligado" }));

    expect(expoCameraMock.mockCameraViewState.latestProps).toMatchObject({ flash: "on" });
    expect(screen.getByRole("button", { name: "Flash ligado" })).toBeTruthy();
  });

  it("still lets a photo be picked from the gallery while the camera is not allowed", async () => {
    const deniedPermission = {
      canAskAgain: true,
      expires: "never" as const,
      granted: false,
      status: "denied" as ExpoCamera.PermissionStatus
    };
    jest
      .spyOn(ExpoCamera, "useCameraPermissions")
      .mockReturnValue([deniedPermission, jest.fn(), jest.fn()]);
    expoImagePickerMock.mockLaunchImageLibraryAsync.mockResolvedValue({
      assets: [
        { duration: null, height: 100, type: "image", uri: "file://gallery-photo.jpg", width: 100 }
      ],
      canceled: false
    });
    render(<CameraScreen />);

    expect(screen.getByTestId("camera-capture-button")).toBeDisabled();
    fireEvent.press(screen.getByTestId("camera-gallery-button"));

    await waitFor(() => expectShot("photo", "file://gallery-photo.jpg"));
    expect(screen.queryByTestId("camera-permission")).toBeNull();
  });

  describe("CameraScreen today's theme", () => {
    const SAUDADE = { day: "2026-12-04", theme_id: "t-1", title: "Saudade" };

    it("shows no theme row on a day without a theme", async () => {
      await renderCamera();

      expect(screen.queryByTestId("camera-today-theme")).toBeNull();
    });

    it("shows today's theme and takes it off this Recorda with the ×", async () => {
      mockTodayTheme = SAUDADE;
      await renderCamera();

      expect(screen.getByLabelText("Tema do dia: Saudade")).toBeTruthy();
      fireEvent.press(screen.getByRole("button", { name: "Remover o tema Saudade deste recorda" }));

      expect(mockToggleTheme).toHaveBeenCalledTimes(1);
    });

    it("offers to undo once the theme is off, keeping the row", async () => {
      mockTodayTheme = SAUDADE;
      mockThemeDeselected = true;
      await renderCamera();

      expect(screen.getByText("Tema removido deste recorda.")).toBeTruthy();
      expect(screen.queryByTestId("camera-theme-remove")).toBeNull();
      fireEvent.press(screen.getByRole("button", { name: "Usar de novo o tema Saudade" }));

      expect(mockToggleTheme).toHaveBeenCalledTimes(1);
    });

    it("shortens the frame by the theme row, as the Feed does", async () => {
      const { unmount } = await renderCamera();
      const plain = screen.getByTestId("camera-stage").props.style;
      unmount();

      mockTodayTheme = SAUDADE;
      await renderCamera();
      const themed = screen.getByTestId("camera-stage").props.style;

      const height = (style: unknown) =>
        ([style].flat(Infinity) as { height?: number }[]).reduce(
          (found, part) => part?.height ?? found,
          0
        );
      expect(height(plain) - height(themed)).toBe(40);
    });
  });
});
