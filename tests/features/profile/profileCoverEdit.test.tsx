import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, StyleSheet } from "react-native";
import { I18nextProvider } from "react-i18next";
import { PaperProvider } from "react-native-paper";

import { ToastProvider } from "@/components/ui/ToastProvider";
import { AUTH_ME_QUERY_KEY, type CurrentUser } from "@/features/auth/api/getCurrentUser";
import { getMusicPreferences } from "@/features/onboarding/api/music";
import { ProfileCoverEditScreen } from "@/features/profile";
import { ProfileCoverHeader } from "@/features/profile/components/ProfileCoverHeader";
import { profileService } from "@/features/profile/services/profileService";
import type { ProfileCover, ProfileRead, RecordaGridItem } from "@/features/profile/types";
import { coverImagesFor } from "@/features/profile/utils/profileCoverImages";
import { i18n } from "@/i18n";
import { AUTH_TOKEN_QUERY_KEY } from "@/services/api";
import { paperTheme } from "@/theme";

import { mockSaveAsync, resetImageManipulatorMock } from "../../mocks/expoImageManipulator";
import {
  mockLaunchImageLibraryAsync,
  mockRequestMediaLibraryPermissionsAsync,
  resetImagePickerMock
} from "../../mocks/expoImagePicker";

jest.mock("@/features/profile/services/profileService", () => ({
  profileService: {
    getMyProfile: jest.fn(),
    getUserRecordas: jest.fn(),
    updateCover: jest.fn(),
    uploadCoverPhoto: jest.fn()
  }
}));

jest.mock("@/features/onboarding/api/music", () => ({
  ...jest.requireActual("@/features/onboarding/api/music"),
  getMusicPreferences: jest.fn()
}));

const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: jest.fn() })
}));

const mockGetMyProfile = profileService.getMyProfile as jest.Mock;
const mockGetUserRecordas = profileService.getUserRecordas as jest.Mock;
const mockUpdateCover = profileService.updateCover as jest.Mock;
const mockUploadCoverPhoto = profileService.uploadCoverPhoto as jest.Mock;

const ME: CurrentUser = {
  name: "Natalia Yuk",
  onboarding_completed: true,
  role: "USER",
  user_id: "user-1",
  username: "natalia"
};

const SONG_COVER = "https://cdn-images.dzcdn.net/images/cover/song.jpg";
const recorda = (n: number): RecordaGridItem => ({
  created_at: "2026-12-01T12:00:00Z",
  media_type: "PHOTO",
  media_url: `/api/v1/recordas/media/${n}.jpg`,
  recorda_id: `r${n}`,
  song_artist_name: "Artist",
  song_cover_url: `https://cdn-images.dzcdn.net/images/cover/r${n}.jpg`,
  song_title: `Song ${n}`
});

function profileWith(cover?: ProfileCover): ProfileRead {
  return {
    can_view_content: true,
    counts: { followers: 1, following: 1, recordas: 6 },
    cover,
    favorite_song: {
      artist_name: "Muse",
      cover_url: SONG_COVER,
      deezer_track_id: "1",
      preview_url: null,
      title: "Starlight"
    },
    is_private: false,
    name: ME.name,
    profile_picture_url: null,
    relationship: { follow_id: null, follow_status: "nenhuma", is_self: true },
    streak: null,
    user_id: ME.user_id,
    username: ME.username
  };
}

function renderEditor() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { gcTime: Infinity, retry: false } }
  });
  client.setQueryData(AUTH_TOKEN_QUERY_KEY, null);
  client.setQueryData(AUTH_ME_QUERY_KEY, ME);
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <PaperProvider theme={paperTheme}>
          <ToastProvider>
            <ProfileCoverEditScreen />
          </ToastProvider>
        </PaperProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
  return client;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetImagePickerMock();
  resetImageManipulatorMock();
  void i18n.changeLanguage("pt-BR");
  (getMusicPreferences as jest.Mock).mockResolvedValue({ artists: [], genres: [], track: null });
  mockGetUserRecordas.mockResolvedValue({
    items: [recorda(1), recorda(2), recorda(3), recorda(4), recorda(5)],
    next_cursor: null
  });
});

describe("coverImagesFor", () => {
  const auto = ["a.jpg", "b.jpg"];

  it("uses the chosen music pictures, the photo, or the automatic set", () => {
    expect(
      coverImagesFor({ image_urls: ["x", "y"], mode: "MUSIC", photo_url: null }, auto)
    ).toEqual(["x", "y"]);
    expect(coverImagesFor({ image_urls: [], mode: "PHOTO", photo_url: "/p.jpg" }, auto)).toEqual([
      "/p.jpg"
    ]);
    expect(coverImagesFor({ image_urls: [], mode: "AUTO", photo_url: null }, auto)).toBe(auto);
    // A backend without the cover routes sends no cover at all.
    expect(coverImagesFor(undefined, auto)).toBe(auto);
  });
});

describe("Editar capa button", () => {
  it("shows on the cover only when the screen offers editing", () => {
    const onEditCover = jest.fn();
    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={new QueryClient()}>
          <ProfileCoverHeader
            avatarUrl={null}
            coverHeight={200}
            coverImageUrls={[]}
            favoriteSong={null}
            name="Natalia"
            onEditCover={onEditCover}
            username="natalia"
          />
        </QueryClientProvider>
      </I18nextProvider>
    );
    fireEvent.press(screen.getByRole("button", { name: "Editar capa" }));
    expect(onEditCover).toHaveBeenCalledTimes(1);
  });
});

describe("ProfileCoverEditScreen", () => {
  it("picks up to four pictures of the person's music, in the order tapped", async () => {
    mockGetMyProfile.mockResolvedValue(profileWith());
    mockUpdateCover.mockResolvedValue({
      image_urls: [recorda(2).song_cover_url, SONG_COVER],
      mode: "MUSIC",
      photo_url: null
    });
    renderEditor();

    fireEvent.press(await screen.findByTestId("profile-cover-mode-MUSIC"));
    const tiles = await screen.findAllByTestId("profile-cover-candidate");
    // Sized in points, never a percentage that can collapse to nothing on device.
    const [{ width }] = [StyleSheet.flatten(tiles[0].props.style)];
    expect(typeof width).toBe("number");
    expect(width).toBeGreaterThan(40);
    // Favorite song first, then the Recordas' songs.
    expect(tiles).toHaveLength(6);
    fireEvent.press(tiles[2]); // r2
    fireEvent.press(tiles[0]); // favorite song
    expect(screen.getByText(/2 de 4/)).toBeTruthy();

    // A fifth can't be added once four are picked.
    fireEvent.press(tiles[3]);
    fireEvent.press(tiles[4]);
    expect(tiles[5]).toBeDisabled();
    fireEvent.press(tiles[3]); // unpick
    fireEvent.press(tiles[4]); // unpick

    fireEvent.press(screen.getByTestId("profile-cover-save"));
    await waitFor(() =>
      expect(mockUpdateCover).toHaveBeenCalledWith({
        image_urls: [recorda(2).song_cover_url, SONG_COVER],
        mode: "MUSIC"
      })
    );
    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
  });

  it("goes back to the automatic cover, and won't save what didn't change", async () => {
    mockGetMyProfile.mockResolvedValue(
      profileWith({ image_urls: [SONG_COVER], mode: "MUSIC", photo_url: null })
    );
    mockUpdateCover.mockResolvedValue({ image_urls: [], mode: "AUTO", photo_url: null });
    renderEditor();

    await waitFor(() =>
      expect(screen.getByTestId("profile-cover-mode-MUSIC")).toHaveProp("accessibilityState", {
        checked: true
      })
    );
    expect(screen.getByTestId("profile-cover-save")).toBeDisabled();

    fireEvent.press(screen.getByTestId("profile-cover-mode-AUTO"));
    fireEvent.press(screen.getByTestId("profile-cover-save"));
    await waitFor(() => expect(mockUpdateCover).toHaveBeenCalledWith({ mode: "AUTO" }));
  });

  it("asks for a photo before saving the photo cover", async () => {
    mockGetMyProfile.mockResolvedValue(profileWith());
    renderEditor();

    fireEvent.press(await screen.findByTestId("profile-cover-mode-PHOTO"));
    expect(screen.getByText("Escolher da galeria")).toBeTruthy();
    expect(screen.getByTestId("profile-cover-save")).toBeDisabled();
  });

  it("uploads a gallery photo, resized, as the cover", async () => {
    mockGetMyProfile.mockResolvedValue(profileWith());
    mockLaunchImageLibraryAsync.mockResolvedValue({
      assets: [{ height: 3000, uri: "file://original.jpg", width: 4000 }],
      canceled: false
    });
    mockUploadCoverPhoto.mockResolvedValue({
      image_urls: [],
      mode: "PHOTO",
      photo_url: "/api/v1/recordas/media/cover-1.jpg"
    });
    renderEditor();

    fireEvent.press(await screen.findByTestId("profile-cover-mode-PHOTO"));
    fireEvent.press(screen.getByTestId("profile-cover-photo-pick"));
    expect(await screen.findByText("Trocar foto")).toBeTruthy();
    expect(mockSaveAsync).toHaveBeenCalledWith({ compress: 0.8, format: "jpeg" });

    fireEvent.press(screen.getByTestId("profile-cover-save"));
    await waitFor(() => expect(mockUploadCoverPhoto).toHaveBeenCalledWith("file://compressed.jpg"));
    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
  });

  it("asks to open the settings when the photos are not allowed", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockGetMyProfile.mockResolvedValue(profileWith());
    mockRequestMediaLibraryPermissionsAsync.mockResolvedValue({
      canAskAgain: false,
      granted: false,
      status: "denied"
    });
    renderEditor();

    fireEvent.press(await screen.findByTestId("profile-cover-mode-PHOTO"));
    fireEvent.press(screen.getByTestId("profile-cover-photo-pick"));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        "Permita o acesso às fotos para escolher a capa.",
        undefined,
        expect.any(Array)
      )
    );
    expect(mockLaunchImageLibraryAsync).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it("says so when the cover can't be saved, and stays on the screen", async () => {
    mockGetMyProfile.mockResolvedValue(profileWith());
    mockUpdateCover.mockRejectedValue(new Error("offline"));
    renderEditor();

    fireEvent.press(await screen.findByTestId("profile-cover-mode-MUSIC"));
    fireEvent.press((await screen.findAllByTestId("profile-cover-candidate"))[0]);
    fireEvent.press(screen.getByTestId("profile-cover-save"));

    expect(
      await screen.findByText("Não foi possível salvar a capa. Tente novamente.")
    ).toBeTruthy();
    expect(mockGoBack).not.toHaveBeenCalled();
  });
});
