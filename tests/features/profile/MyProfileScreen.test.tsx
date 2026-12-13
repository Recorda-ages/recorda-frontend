import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";
import { PaperProvider } from "react-native-paper";

import { ToastProvider } from "@/components/ui/ToastProvider";
import { AUTH_ME_QUERY_KEY, type CurrentUser } from "@/features/auth/api/getCurrentUser";
import { retrospectiveServiceMock } from "@/features/memories-retrospective/mocks/retrospectiveMock";
import { retrospectiveService } from "@/features/memories-retrospective/services/retrospectiveService";
import { getMusicPreferences } from "@/features/onboarding/api/music";
import type { MusicPreferences } from "@/features/onboarding/types";
import { MyProfileScreen } from "@/features/profile";
import { profileService } from "@/features/profile/services/profileService";
import type { ProfileRead, RecordaGridItem, RecordaGridPage } from "@/features/profile/types";
import { i18n } from "@/i18n";
import { ApiError, AUTH_TOKEN_QUERY_KEY } from "@/services/api";
import { paperTheme } from "@/theme";

jest.mock("@/features/profile/services/profileService", () => ({
  profileService: {
    deleteAvatar: jest.fn(),
    getMyProfile: jest.fn(),
    getUserRecordas: jest.fn(),
    uploadAvatar: jest.fn()
  }
}));

jest.mock("@/features/memories-retrospective/services/retrospectiveService", () => ({
  retrospectiveService: {
    getAvailablePeriods: jest.fn(),
    getRetrospective: jest.fn()
  }
}));

// The real picker/menu is covered by avatarUpload.test.tsx. This screen harness
// exercises its callbacks without Paper's native measurement and animation timers.
jest.mock("@/features/profile/components/AvatarPickerMenu", () => {
  const { Pressable, View } = jest.requireActual("react-native") as typeof import("react-native");
  return {
    AvatarPickerMenu: ({
      anchor,
      hasAvatar,
      onDismiss,
      onEditCover,
      onPick,
      onRemove,
      visible
    }: import("react").ComponentProps<
      typeof import("@/features/profile/components/AvatarPickerMenu").AvatarPickerMenu
    >) => (
      <View>
        {anchor}
        {visible ? (
          <View>
            <Pressable
              testID="avatar-menu-gallery"
              onPress={() => {
                onDismiss();
                onPick("file://compressed.jpg");
              }}
            />
            {onEditCover ? (
              <Pressable
                testID="avatar-menu-cover"
                onPress={() => {
                  onDismiss();
                  onEditCover();
                }}
              />
            ) : null}
            {hasAvatar ? (
              <Pressable
                testID="avatar-menu-remove"
                onPress={() => {
                  onDismiss();
                  onRemove();
                }}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    )
  };
});

jest.mock("@/features/memories-calendar/services/memoryCalendarService", () => ({
  memoryCalendarService: {
    getDayMemories: jest.fn(),
    getMonthCalendar: jest.fn((year: number, month: number) =>
      Promise.resolve({ active_days_count: 0, days: [], month, total_memories: 0, year })
    )
  }
}));

jest.mock("@/features/onboarding/api/music", () => ({
  ...jest.requireActual("@/features/onboarding/api/music"),
  getMusicPreferences: jest.fn()
}));

const mockNavigate = jest.fn();
const mockReset = jest.fn();
const mockStackState = {
  index: 1,
  routes: [
    { key: "feed-1", name: "Feed" },
    { key: "profile-1", name: "Profile" }
  ]
};

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({
    getState: () => mockStackState,
    navigate: mockNavigate,
    reset: mockReset
  })
}));

const mockGetMyProfile = profileService.getMyProfile as jest.Mock;
const mockGetUserRecordas = profileService.getUserRecordas as jest.Mock;
const mockUploadAvatar = profileService.uploadAvatar as jest.Mock;
const mockDeleteAvatar = profileService.deleteAvatar as jest.Mock;
const mockGetMusicPreferences = getMusicPreferences as jest.Mock;
const mockGetAvailablePeriods = retrospectiveService.getAvailablePeriods as jest.Mock;
const mockGetRetrospective = retrospectiveService.getRetrospective as jest.Mock;

const ME: CurrentUser = {
  name: "Natalia Yuk",
  onboarding_completed: true,
  role: "USER",
  user_id: "user-1",
  username: "natalia"
};

const PROFILE: ProfileRead = {
  can_view_content: true,
  counts: { followers: 15, following: 256, recordas: 6 },
  favorite_song: {
    artist_name: "Muse",
    cover_url: "https://cdn-images.dzcdn.net/images/cover/starlight.jpg",
    deezer_track_id: "3135553",
    preview_url: null,
    title: "Starlight"
  },
  is_private: false,
  name: "Natalia Yuk",
  profile_picture_url: null,
  relationship: { follow_id: null, follow_status: "nenhuma", is_self: true },
  streak: { current_days: 12, published_today: true },
  user_id: "user-1",
  username: "natalia"
};

const PREFERENCES: MusicPreferences = {
  artists: [
    { id: 412, name: "Imagine Dragons" },
    { id: 7, name: "Muse" }
  ],
  genres: [
    { id: 85, name: "Indie Rock" },
    { id: 152, name: "Rock" }
  ],
  track: { artist: "Muse", id: 3135553, title: "Starlight" }
};

function photo(id: string, createdAt: string): RecordaGridItem {
  return {
    created_at: createdAt,
    media_type: "PHOTO",
    media_url: `/api/v1/recordas/media/${id}.jpg`,
    recorda_id: id,
    song_artist_name: "Muse",
    song_cover_url: "",
    song_title: "Starlight"
  };
}

const PAGE: RecordaGridPage = {
  items: [photo("r3", "2026-10-27T12:00:00Z"), photo("r2", "2026-10-26T12:00:00Z")],
  next_cursor: null
};

const clients: QueryClient[] = [];

function renderScreen() {
  const client = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      // `retry` comes from the hooks; only the delay is removed here.
      queries: { gcTime: Infinity, retryDelay: 0 }
    }
  });
  clients.push(client);
  client.setQueryData(AUTH_TOKEN_QUERY_KEY, null);
  client.setQueryData(AUTH_ME_QUERY_KEY, ME);

  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <PaperProvider theme={paperTheme}>
          <ToastProvider>
            <MyProfileScreen />
          </ToastProvider>
        </PaperProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );

  return client;
}

async function renderLoaded() {
  const client = renderScreen();
  await screen.findByTestId("profile-header");
  return client;
}

function tileIds() {
  return screen
    .getAllByTestId(/^recorda-grid-item-/)
    .map((tile) => String(tile.props.testID).replace("recorda-grid-item-", ""));
}

function scrollToEnd() {
  fireEvent.scroll(screen.getByTestId("profile-scroll"), {
    nativeEvent: {
      contentOffset: { x: 0, y: 1500 },
      contentSize: { height: 2000, width: 390 },
      layoutMeasurement: { height: 700, width: 390 }
    }
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUploadAvatar.mockReset();
  mockDeleteAvatar.mockReset();
  [
    mockGetMyProfile,
    mockGetUserRecordas,
    mockGetMusicPreferences,
    mockGetAvailablePeriods,
    mockGetRetrospective
  ].forEach((mock) => mock.mockReset());
  mockGetMyProfile.mockResolvedValue(PROFILE);
  mockGetUserRecordas.mockResolvedValue(PAGE);
  mockGetMusicPreferences.mockResolvedValue(PREFERENCES);
  mockGetAvailablePeriods.mockImplementation((signal) =>
    retrospectiveServiceMock.getAvailablePeriods(signal)
  );
  mockGetRetrospective.mockImplementation((period, signal) =>
    retrospectiveServiceMock.getRetrospective(period, signal)
  );
});

afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});

describe("MyProfileScreen", () => {
  it("opens the retrospective story viewer from the pill when a period is available", async () => {
    await renderLoaded();
    expect(screen.queryByTestId("retrospective-screen")).toBeNull();

    fireEvent.press(await screen.findByLabelText("Abrir retrospectiva"));
    fireEvent.press(await screen.findByTestId("retrospective-period-MONTHLY-2026-11"));
    expect(await screen.findByTestId("retrospective-screen")).toBeTruthy();
    expect(screen.getByLabelText("3 Recordas")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("Fechar"));
    expect(screen.queryByTestId("retrospective-screen")).toBeNull();
  });

  it("hides the retrospective pill when the user has no eligible periods", async () => {
    mockGetAvailablePeriods.mockResolvedValueOnce({ periods: [] });
    await renderLoaded();

    await waitFor(() => expect(mockGetAvailablePeriods).toHaveBeenCalled());
    expect(screen.queryByLabelText("Abrir retrospectiva")).toBeNull();
  });

  it("shows the own profile: identity, counters and favorite song, without a follow button", async () => {
    await renderLoaded();

    expect(screen.getByRole("header", { name: "Natalia Yuk" })).toBeTruthy();
    expect(screen.getByText("@natalia")).toBeTruthy();
    expect(screen.getByLabelText("6 Recordas")).toBeTruthy();
    expect(screen.getByLabelText("15 Seguidores")).toBeTruthy();
    expect(screen.getByLabelText("256 Seguindo")).toBeTruthy();
    expect(screen.getByText("Starlight · Muse")).toBeTruthy();
    expect(screen.queryByText("Seguir")).toBeNull();
    expect(mockGetMyProfile).toHaveBeenCalled();
  });

  it("builds the cover from the favorite song and the music pictures (variation 01)", async () => {
    mockGetMusicPreferences.mockResolvedValue({
      ...PREFERENCES,
      artists: [{ id: 412, name: "Imagine Dragons", pictureUrl: "https://cdn/artist-412.jpg" }]
    });
    await renderLoaded();

    await waitFor(() =>
      expect(
        screen.getByTestId("profile-cover-image-1", { includeHiddenElements: true })
      ).toBeTruthy()
    );
    expect(
      screen.getByTestId("profile-cover-image-0", { includeHiddenElements: true })
    ).toBeTruthy();
    expect(screen.queryByTestId("profile-cover-empty", { includeHiddenElements: true })).toBeNull();
  });

  it("shows the favorite song as a mini player and the streak in the chips row", async () => {
    await renderLoaded();

    const player = screen.getByTestId("profile-favorite-song");
    expect(within(player).getByText("Música favorita")).toBeTruthy();
    // No preview URL in the fixture: nothing to play, so no play button.
    expect(screen.queryByTestId("profile-favorite-song-toggle")).toBeNull();
    expect(
      within(screen.getByTestId("profile-chips")).getByTestId("profile-streak-active")
    ).toBeTruthy();
  });

  it("keeps a single menu button over the cover and the retrospective in the body", async () => {
    await renderLoaded();

    const bar = within(screen.getByTestId("profile-top-bar"));
    expect(bar.getByLabelText("Mais opções")).toBeTruthy();
    expect(bar.queryByLabelText("Abrir retrospectiva")).toBeNull();
    expect(await screen.findByTestId("retrospective-pill")).toBeTruthy();
  });

  it("shows a new account's profile without a favorite song", async () => {
    mockGetMyProfile.mockResolvedValue({ ...PROFILE, favorite_song: null });
    mockGetMusicPreferences.mockResolvedValue({ artists: [], genres: [], track: null });
    await renderLoaded();

    expect(screen.getByText("Natalia Yuk")).toBeTruthy();
    expect(screen.queryByTestId("profile-favorite-song")).toBeNull();
    expect(screen.getByTestId("profile-scroll")).toBeTruthy();
    expect(mockReset).not.toHaveBeenCalled();
  });

  it("shows only the first favorite artist and genre", async () => {
    await renderLoaded();

    expect(await screen.findByLabelText("Artista favorito: Imagine Dragons")).toBeTruthy();
    expect(screen.getByLabelText("Gênero favorito: Indie Rock")).toBeTruthy();
    expect(screen.queryByLabelText("Artista favorito: Muse")).toBeNull();
    expect(screen.queryByLabelText("Gênero favorito: Rock")).toBeNull();
  });

  it("shows the profile while the music preferences are still loading", async () => {
    mockGetMusicPreferences.mockReturnValue(new Promise(() => undefined));
    await renderLoaded();

    expect(screen.getByText("Starlight · Muse")).toBeTruthy();
    expect(screen.queryByTestId(/^profile-favorite-artist-/)).toBeNull();
  });

  it("keeps the profile when the music preferences fail", async () => {
    mockGetMusicPreferences.mockRejectedValue(new ApiError("SERVER", "Boom", 500, null));
    await renderLoaded();

    await waitFor(() => expect(mockGetMusicPreferences).toHaveBeenCalled());
    expect(screen.getByText("Natalia Yuk")).toBeTruthy();
    expect(screen.queryByTestId(/^profile-favorite-artist-/)).toBeNull();
    expect(screen.queryByText("Não foi possível carregar o perfil.")).toBeNull();
  });

  describe("streak badge", () => {
    it("shows a single streak badge as the first information chip, without a hint after publishing today", async () => {
      await renderLoaded();

      expect(screen.getAllByTestId("profile-streak-active")).toHaveLength(1);
      expect(
        within(screen.getByTestId("profile-chips")).getByText("12 dias de streak")
      ).toBeTruthy();
      expect(screen.getByText("12 dias de streak")).toBeTruthy();
      expect(screen.queryByTestId("profile-streak-hint")).toBeNull();
    });

    it("asks to publish today to keep the streak", async () => {
      mockGetMyProfile.mockResolvedValue({
        ...PROFILE,
        streak: { current_days: 3, published_today: false }
      });
      await renderLoaded();

      expect(screen.getByText("3 dias de streak")).toBeTruthy();
      expect(screen.getByText("Publique hoje para manter")).toBeTruthy();
    });

    it("shows 'Sem sequência' with the hint to start a streak", async () => {
      mockGetMyProfile.mockResolvedValue({
        ...PROFILE,
        streak: { current_days: 0, published_today: false }
      });
      await renderLoaded();

      expect(screen.getByText("Sem sequência")).toBeTruthy();
      expect(screen.getByText("Publique hoje para começar")).toBeTruthy();
    });

    it("hides the badge when the profile has no streak", async () => {
      mockGetMyProfile.mockResolvedValue({ ...PROFILE, streak: null });
      await renderLoaded();

      expect(screen.getByText("@natalia")).toBeTruthy();
      expect(screen.queryByTestId("profile-streak-active")).toBeNull();
      expect(screen.queryByTestId("profile-streak-inactive")).toBeNull();
      expect(screen.getByText("Starlight · Muse")).toBeTruthy();
    });
  });

  describe("Recordas grid", () => {
    it("loads the own Recordas and keeps the backend order", async () => {
      await renderLoaded();

      await screen.findByTestId("recorda-grid");
      expect(mockGetUserRecordas).toHaveBeenCalledWith("user-1", null, expect.any(AbortSignal));
      expect(tileIds()).toEqual(["r3", "r2"]);
    });

    it("shows the empty state when there are no Recordas", async () => {
      mockGetUserRecordas.mockResolvedValue({ items: [], next_cursor: null });
      await renderLoaded();

      expect(await screen.findByText("Nenhuma Recorda publicada ainda.")).toBeTruthy();
    });

    it("opens the Recordas as a Feed at the one tapped", async () => {
      await renderLoaded();

      fireEvent.press(await screen.findByTestId("recorda-grid-item-r2"));

      expect(mockNavigate).toHaveBeenCalledWith("ProfileRecordas", {
        recordaId: "r2",
        userId: "user-1"
      });
    });

    it("requests the next page near the end of the scroll, once at a time", async () => {
      let resolveNext: (page: RecordaGridPage) => void = () => undefined;
      mockGetUserRecordas
        .mockResolvedValueOnce({ ...PAGE, next_cursor: "cursor-2" })
        .mockReturnValueOnce(new Promise((resolve) => (resolveNext = resolve)));
      await renderLoaded();
      await screen.findByTestId("recorda-grid");

      scrollToEnd();
      await waitFor(() => expect(mockGetUserRecordas).toHaveBeenCalledTimes(2));
      expect(mockGetUserRecordas).toHaveBeenLastCalledWith(
        "user-1",
        "cursor-2",
        expect.any(AbortSignal)
      );
      expect(await screen.findByTestId("recorda-grid-loading-more")).toBeTruthy();

      scrollToEnd();
      expect(mockGetUserRecordas).toHaveBeenCalledTimes(2);

      await act(async () =>
        resolveNext({ items: [photo("r1", "2026-10-25T12:00:00Z")], next_cursor: null })
      );
      await waitFor(() => expect(tileIds()).toEqual(["r3", "r2", "r1"]));
    });

    it("ignores repeated scroll events while the next page is on its way", async () => {
      mockGetUserRecordas
        .mockResolvedValueOnce({ ...PAGE, next_cursor: "cursor-2" })
        .mockReturnValueOnce(new Promise(() => undefined));
      await renderLoaded();
      await screen.findByTestId("recorda-grid");

      // Back to back, without waiting for the screen to show the "loading more" state.
      scrollToEnd();
      scrollToEnd();
      scrollToEnd();

      await waitFor(() => expect(mockGetUserRecordas).toHaveBeenCalledTimes(2));
      expect(
        mockGetUserRecordas.mock.calls.filter(([, cursor]) => cursor === "cursor-2")
      ).toHaveLength(1);
    });

    it("keeps the loaded Recordas when the next page fails", async () => {
      mockGetUserRecordas
        .mockResolvedValueOnce({ ...PAGE, next_cursor: "cursor-2" })
        .mockRejectedValueOnce(new ApiError("SERVER", "Boom", 500, null))
        .mockRejectedValueOnce(new ApiError("SERVER", "Boom", 500, null));
      await renderLoaded();
      await screen.findByTestId("recorda-grid");

      scrollToEnd();

      expect(await screen.findByText("Não foi possível carregar mais Recordas.")).toBeTruthy();
      expect(tileIds()).toEqual(["r3", "r2"]);
    });

    it("refreshes profile and grid on pull to refresh", async () => {
      await renderLoaded();
      await screen.findByTestId("recorda-grid");
      const profileCalls = mockGetMyProfile.mock.calls.length;
      const gridCalls = mockGetUserRecordas.mock.calls.length;

      await act(async () => {
        screen.getByTestId("profile-scroll").props.refreshControl.props.onRefresh();
      });

      await waitFor(() => expect(mockGetMyProfile.mock.calls.length).toBe(profileCalls + 1));
      expect(mockGetUserRecordas.mock.calls.length).toBe(gridCalls + 1);
    });
  });

  describe("tabs", () => {
    it("shows the metrics dashboard instead of the grid", async () => {
      await renderLoaded();
      fireEvent.press(screen.getByRole("tab", { name: "Métricas" }));
      expect(screen.getByText("30 dias")).toBeTruthy();
      expect(screen.queryByTestId("recorda-grid")).toBeNull();
    });

    it("shows the memory calendar on Calendário instead of the grid", async () => {
      await renderLoaded();
      fireEvent.press(screen.getByRole("tab", { name: "Calendário" }));
      expect(await screen.findByText("Nenhuma memória neste mês")).toBeTruthy();
      expect(screen.getByTestId("memory-calendar-grid")).toBeTruthy();
      expect(screen.queryByTestId("profile-coming-soon-calendar")).toBeNull();
      expect(screen.queryByTestId("recorda-grid")).toBeNull();
    });
  });

  describe("navigation", () => {
    it("opens Settings from the menu", async () => {
      await renderLoaded();

      fireEvent.press(screen.getByRole("button", { name: "Mais opções" }));
      fireEvent.press(screen.getByRole("button", { name: "Configurações" }));

      expect(mockNavigate).toHaveBeenCalledWith("Settings");
    });

    it("opens the account screen from Editar perfil in the menu", async () => {
      await renderLoaded();

      fireEvent.press(screen.getByRole("button", { name: "Mais opções" }));
      fireEvent.press(screen.getByRole("button", { name: "Editar perfil" }));

      expect(mockNavigate).toHaveBeenCalledWith("Account");
      expect(screen.queryByTestId("profile-menu")).toBeNull();
    });

    it("opens the followers and following lists on the right tab", async () => {
      await renderLoaded();

      fireEvent.press(screen.getByRole("button", { name: "15 Seguidores" }));
      fireEvent.press(screen.getByRole("button", { name: "256 Seguindo" }));

      expect(mockNavigate).toHaveBeenNthCalledWith(1, "Friends", {
        tab: "seguidores",
        userId: "user-1"
      });
      expect(mockNavigate).toHaveBeenNthCalledWith(2, "Friends", {
        tab: "seguindo",
        userId: "user-1"
      });
    });

    it("leaves the bottom tab bar to the tab navigator", async () => {
      await renderLoaded();

      // MainTabs renders the bar once, outside the tab screens.
      for (const tab of ["camera", "feed", "profile"]) {
        expect(screen.queryByTestId(`tab-bar-${tab}`)).toBeNull();
      }
    });
  });

  describe("errors", () => {
    it("shows an error with a retry for a failed profile", async () => {
      // A 500 is retried once by the hook before the error shows.
      mockGetMyProfile
        .mockRejectedValueOnce(new ApiError("SERVER", "Boom", 500, null))
        .mockRejectedValueOnce(new ApiError("SERVER", "Boom", 500, null))
        .mockResolvedValueOnce(PROFILE);
      renderScreen();

      expect(await screen.findByText("Não foi possível carregar o perfil.")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Mais opções" })).toBeTruthy();
      fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));

      expect(await screen.findByTestId("profile-header")).toBeTruthy();
    });

    it("shows an unexpected conflict as a recoverable error", async () => {
      mockGetMyProfile.mockRejectedValue(
        new ApiError("CONFLICT", "Complete o onboarding musical.", 409, null)
      );
      renderScreen();

      expect(await screen.findByText("Não foi possível carregar o perfil.")).toBeTruthy();
      expect(mockReset).not.toHaveBeenCalled();
      expect(mockGetMyProfile).toHaveBeenCalledTimes(1);
    });
  });
});

describe("MyProfileScreen avatar", () => {
  it("edits the cover from the avatar sheet, with no button on the cover", async () => {
    mockGetMyProfile.mockResolvedValue(PROFILE);
    await renderLoaded();

    expect(screen.queryByTestId("profile-edit-cover")).toBeNull();
    fireEvent.press(screen.getByTestId("profile-edit-avatar"));
    fireEvent.press(await screen.findByTestId("avatar-menu-cover"));
    expect(mockNavigate).toHaveBeenCalledWith("ProfileCoverEdit");
  });

  it("removes the photo through the edit menu and the confirmation dialog", async () => {
    mockGetMyProfile.mockResolvedValue({ ...PROFILE, profile_picture_url: "/media/me.jpg" });
    mockDeleteAvatar.mockResolvedValue(undefined);
    await renderLoaded();

    fireEvent.press(screen.getByTestId("profile-edit-avatar"));
    const removeItem = await screen.findByTestId("avatar-menu-remove");
    await act(async () => fireEvent.press(removeItem));
    fireEvent.press(await screen.findByTestId("remove-avatar-confirm"));

    await waitFor(() => expect(mockDeleteAvatar).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId("profile-avatar-fallback")).toBeTruthy();
    expect(screen.getAllByTestId("profile-streak-active")).toHaveLength(1);
    expect(screen.getByText("12 dias de streak")).toBeTruthy();
  });
});

describe("MyProfileScreen avatar and streak integration", () => {
  it("preserves the streak and hint when an avatar upload completes", async () => {
    const serverUrl = "https://cdn.example.com/new-avatar.jpg";
    mockUploadAvatar.mockResolvedValueOnce({ profile_picture_url: serverUrl });
    mockGetMyProfile.mockResolvedValue({
      ...PROFILE,
      streak: { current_days: 3, published_today: false }
    });
    await renderLoaded();

    fireEvent.press(screen.getByTestId("profile-edit-avatar"));
    const galleryItem = await screen.findByTestId("avatar-menu-gallery");
    await act(async () => fireEvent.press(galleryItem));
    await waitFor(() =>
      expect(screen.getByTestId("profile-avatar").props.source[0].uri).toBe(serverUrl)
    );
    expect(mockUploadAvatar).toHaveBeenCalledWith("file://compressed.jpg");
    await waitFor(() => expect(screen.queryByTestId("profile-avatar-uploading")).toBeNull());
    expect(screen.getByTestId("profile-avatar").props.source[0].uri).toBe(serverUrl);
    expect(screen.getAllByTestId("profile-streak-active")).toHaveLength(1);
    expect(screen.getByText("3 dias de streak")).toBeTruthy();
    expect(screen.getByText("Publique hoje para manter")).toBeTruthy();
  });
});

it("opens every favorite artist and genre from the chips of the own profile", async () => {
  await renderLoaded();

  expect(screen.queryByTestId("profile-favorite-artist-7")).toBeNull();
  fireEvent.press(await screen.findByTestId("profile-favorite-genre-85"));

  const sheet = within(screen.getByTestId("music-tastes-sheet"));
  for (const id of ["music-tastes-artist-412", "music-tastes-artist-7"]) {
    expect(sheet.getByTestId(id)).toBeTruthy();
  }
  for (const id of ["music-tastes-genre-85", "music-tastes-genre-152"]) {
    expect(sheet.getByTestId(id)).toBeTruthy();
  }
  expect(sheet.getByText("Gosto musical")).toBeTruthy();

  fireEvent.press(sheet.getByTestId("music-tastes-edit"));
  expect(mockNavigate).toHaveBeenCalledWith("EditMusicPreferences");
});

it("changes the favorite song from the music tastes sheet, straight on the song step", async () => {
  await renderLoaded();

  fireEvent.press(await screen.findByTestId("profile-favorite-genre-85"));
  const sheet = within(screen.getByTestId("music-tastes-sheet"));
  expect(sheet.getByText("Música favorita")).toBeTruthy();
  fireEvent.press(sheet.getByTestId("music-tastes-change-song"));
  expect(mockNavigate).toHaveBeenCalledWith("EditMusicPreferences", { startAt: "song" });
});
