import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";
import { Dimensions, FlatList } from "react-native";

import { ToastProvider } from "@/components/ui";
import { AUTH_ME_QUERY_KEY, type CurrentUser } from "@/features/auth/api/getCurrentUser";
import { FeedProvider, FeedScreen } from "@/features/feed";
import { FeedAudioProvider } from "@/features/feed/state/FeedAudioContext";
import { useFollowingFeed } from "@/features/feed/hooks/useFollowingFeed";
import { useGeneralFeed } from "@/features/feed/hooks/useGeneralFeed";
import { feedService } from "@/features/feed/services/feedService";
import { dailyThemeService } from "@/features/daily-theme";
import type { FeedItem, FeedPage } from "@/features/feed/types";
import { i18n } from "@/i18n";
import { ApiError, authApiClient } from "@/services/api";

import { mockAudioPlayer, resetAudioMock } from "../../mocks/expoAudio";
import { trendService } from "@/features/trends/api/trendService";

import { buildResponse as buildTrendResponse, buildCurrentTrend } from "../trends/trendFixtures";

const mockNavigate = jest.fn();
const mockReset = jest.fn();
const mockStackState = { index: 0, routes: [{ key: "feed-1", name: "Feed" }] };
const queryClients: QueryClient[] = [];
// Listeners the Feed puts on the tab navigator, and whether the Feed is the screen on top.
const mockTabPressListeners = new Set<() => void>();
let mockFeedFocused = true;

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({
    getParent: () => ({
      addListener: (_type: string, listener: () => void) => {
        mockTabPressListeners.add(listener);
        return () => mockTabPressListeners.delete(listener);
      }
    }),
    getState: () => mockStackState,
    isFocused: () => mockFeedFocused,
    navigate: mockNavigate,
    reset: mockReset
  })
}));

jest.mock("@/features/notifications", () => ({
  useNotifications: () => ({ data: { pageParams: [0], pages: [{ items: [], unread_count: 3 }] } })
}));

jest.mock("@/features/feed/hooks/useFollowingFeed", () => ({
  useFollowingFeed: jest.fn()
}));

jest.mock("@/features/feed/hooks/useGeneralFeed", () => ({
  useGeneralFeed: jest.fn()
}));

// The Feed reads the timeline (Recordas and trend posts). These tests drive it through the
// old per-tab mocks, with each Recorda wrapped as a timeline entry.
type MockTimelineResult = { data?: { pageParams: unknown[]; pages: { items: unknown[] }[] } };

jest.mock("@/features/trends/hooks/useTrendQueries", () => {
  const wrap = (result: MockTimelineResult | undefined) =>
    result?.data
      ? {
          ...result,
          data: {
            ...result.data,
            pages: result.data.pages.map((page) => ({
              ...page,
              // Entries already shaped as timeline entries (trend posts) pass through.
              items: page.items.map((item) =>
                (item as { kind?: string }).kind ? item : { kind: "RECORDA", recorda: item }
              )
            }))
          }
        }
      : result;
  return {
    ...jest.requireActual("@/features/trends/hooks/useTrendQueries"),
    useTimeline: (scope: string, enabled: boolean) => {
      const general = jest.requireMock("@/features/feed/hooks/useGeneralFeed");
      const following = jest.requireMock("@/features/feed/hooks/useFollowingFeed");
      return wrap(
        scope === "general" ? general.useGeneralFeed(enabled) : following.useFollowingFeed(enabled)
      );
    }
  };
});

const asEntry = (recorda: FeedItem) => ({ kind: "RECORDA" as const, recorda });

const mockedUseFollowingFeed = jest.mocked(useFollowingFeed);
const mockedUseGeneralFeed = jest.mocked(useGeneralFeed);
const mockFetchNextPage = jest.fn();
const mockRefetch = jest.fn();
const mockGeneralFetchNextPage = jest.fn();
const mockGeneralRefetch = jest.fn();

const followingHandlers = { fetchNextPage: mockFetchNextPage, refetch: mockRefetch };
const generalHandlers = { fetchNextPage: mockGeneralFetchNextPage, refetch: mockGeneralRefetch };

type QueryHandlers = typeof followingHandlers;

function buildItem(overrides: Partial<FeedItem> & Pick<FeedItem, "recorda_id">): FeedItem {
  return {
    author: { profile_picture_url: null, user_id: "user-1", username: "lucas_almeida" },
    created_at: "2026-01-01T12:00:00Z",
    description: "Show I-N-C-R-I-V-E-L!",
    is_liked: false,
    likes_count: 12,
    media_type: "PHOTO",
    media_url: "https://cdn.example.com/media-1.jpg",
    song_artist_name: "The American Dawn",
    song_cover_url: "https://cdn.example.com/cover-1.jpg",
    song_preview_url: null,
    song_title: "The Edge",
    ...overrides
  };
}

const FEED_PAGE: FeedPage = {
  items: [buildItem({ recorda_id: "recorda-1" })],
  next_cursor: null
};

// One item from an author the viewer might follow and one from a discovery author. The
// payload deliberately carries no source field: the server already mixed them.
const GENERAL_PAGE: FeedPage = {
  items: [
    buildItem({
      author: { profile_picture_url: null, user_id: "user-a", username: "maria.silva" },
      description: "Sunset session",
      recorda_id: "general-1",
      song_title: "Ocean"
    }),
    buildItem({
      author: { profile_picture_url: null, user_id: "user-b", username: "pedro.lima" },
      description: "Road trip",
      recorda_id: "general-2",
      song_title: "Highway"
    })
  ],
  next_cursor: null
};

function pendingResult(handlers: QueryHandlers = followingHandlers) {
  return {
    data: undefined,
    fetchNextPage: handlers.fetchNextPage,
    hasNextPage: false,
    isError: false,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    isRefetching: false,
    isPending: true,
    isSuccess: false,
    refetch: handlers.refetch
  };
}

function successResult(
  data: FeedPage,
  hasNextPage = false,
  handlers: QueryHandlers = followingHandlers
) {
  return {
    data: { pageParams: [null], pages: [data] },
    fetchNextPage: handlers.fetchNextPage,
    hasNextPage,
    isError: false,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    isRefetching: false,
    isPending: false,
    isSuccess: true,
    refetch: handlers.refetch
  };
}

function errorResult(handlers: QueryHandlers = followingHandlers) {
  return {
    data: undefined,
    fetchNextPage: handlers.fetchNextPage,
    hasNextPage: false,
    isError: true,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    isRefetching: false,
    isPending: false,
    isSuccess: false,
    refetch: handlers.refetch
  };
}

type MockQueryResult =
  | ReturnType<typeof pendingResult>
  | ReturnType<typeof successResult>
  | ReturnType<typeof errorResult>;

function mockFollowing(result: MockQueryResult) {
  mockedUseFollowingFeed.mockReturnValue(result as unknown as ReturnType<typeof useFollowingFeed>);
}

function mockGeneral(result: MockQueryResult) {
  mockedUseGeneralFeed.mockReturnValue(result as unknown as ReturnType<typeof useGeneralFeed>);
}

const TAB_PAGES = { "Para Você": 0, Seguindo: 1 } as const;

/**
 * Taps a feed tab and reports the pager settling on its page, as iOS does when the
 * programmatic scroll ends. The screen only switches tabs at that point.
 */
function switchTab(name: keyof typeof TAB_PAGES) {
  fireEvent.press(screen.getByRole("tab", { name }));
  fireEvent(screen.getByTestId("feed-pager"), "momentumScrollEnd", {
    nativeEvent: { contentOffset: { x: TAB_PAGES[name] * Dimensions.get("window").width } }
  });
}

function renderScreen(currentUser?: CurrentUser) {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      queries: { gcTime: 0, retry: false }
    }
  });
  queryClients.push(queryClient);
  if (currentUser) queryClient.setQueryData(AUTH_ME_QUERY_KEY, currentUser);

  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <FeedProvider>
          <FeedAudioProvider>
            <ToastProvider>
              <FeedScreen />
            </ToastProvider>
          </FeedAudioProvider>
        </FeedProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}

describe("FeedScreen", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    queryClients.forEach((queryClient) => queryClient.clear());
    queryClients.length = 0;
  });

  beforeEach(() => {
    resetAudioMock();
    mockNavigate.mockClear();
    mockReset.mockClear();
    mockFetchNextPage.mockReset();
    mockRefetch.mockReset();
    mockGeneralFetchNextPage.mockReset();
    mockGeneralRefetch.mockReset();
    mockedUseFollowingFeed.mockReset();
    mockedUseGeneralFeed.mockReset();
    mockFollowing(pendingResult(followingHandlers));
    mockGeneral(pendingResult(generalHandlers));
  });

  // Ownership through the real ids: the signed-in user's against each card's author.
  describe("three-dots menu", () => {
    const viewer: CurrentUser = {
      name: "Lucas",
      onboarding_completed: true,
      role: "USER",
      user_id: "22222222-2222-4222-8222-222222222222",
      username: "lucas_almeida"
    };
    const ownRecorda = buildItem({
      author: { profile_picture_url: null, user_id: viewer.user_id, username: viewer.username },
      recorda_id: "44444444-4444-4444-8444-444444444444"
    });
    const otherRecorda = buildItem({
      author: {
        profile_picture_url: null,
        user_id: "33333333-3333-4333-8333-333333333333",
        username: "maria.silva"
      },
      recorda_id: "55555555-5555-4555-8555-555555555555"
    });

    function pressMoreOn(item: FeedItem) {
      fireEvent.press(
        within(screen.getByTestId(`feed-post-${item.recorda_id}`)).getByLabelText("Mais opções")
      );
    }

    beforeEach(() => {
      mockGeneral(
        successResult(
          { items: [ownRecorda, otherRecorda], next_cursor: null },
          false,
          generalHandlers
        )
      );
    });

    it("reports another user's Recorda through the shared report dialog", async () => {
      const reportPost = jest.spyOn(authApiClient, "post").mockResolvedValue({
        created_at: "2026-10-16T12:00:00Z",
        report_id: "66666666-6666-4666-8666-666666666666",
        status: "OPEN"
      });
      renderScreen(viewer);

      pressMoreOn(otherRecorda);
      const menu = within(screen.getByTestId("recorda-card-menu"));
      expect(menu.getAllByRole("button")).toHaveLength(2);
      expect(menu.getByRole("button", { name: "Não interessado" })).toBeDisabled();
      expect(screen.queryByText("Excluir")).toBeNull();
      expect(mockNavigate).not.toHaveBeenCalled();

      fireEvent.press(menu.getByRole("button", { name: "Denunciar" }));
      expect(screen.getByText("Denunciar Recorda")).toBeTruthy();
      fireEvent.press(screen.getByRole("button", { name: "Denunciar" }));

      await waitFor(() =>
        expect(reportPost).toHaveBeenCalledWith(`/recordas/${otherRecorda.recorda_id}/reports`, {
          description: null
        })
      );
    });

    it("shares only the signed-in user's own Recorda", () => {
      renderScreen(viewer);

      expect(
        within(screen.getByTestId(`feed-post-${otherRecorda.recorda_id}`)).queryByLabelText(
          "Compartilhar"
        )
      ).toBeNull();
      fireEvent.press(
        within(screen.getByTestId(`feed-post-${ownRecorda.recorda_id}`)).getByLabelText(
          "Compartilhar"
        )
      );
      expect(mockNavigate).toHaveBeenCalledWith(
        "ShareCard",
        expect.objectContaining({
          artistName: ownRecorda.song_artist_name,
          songTitle: ownRecorda.song_title
        })
      );
    });

    it("offers only an enabled Delete on the signed-in user's own Recorda", () => {
      renderScreen(viewer);

      pressMoreOn(ownRecorda);

      const menu = within(screen.getByTestId("recorda-card-menu"));
      expect(menu.getAllByRole("button")).toHaveLength(1);
      expect(menu.getByRole("button", { name: "Excluir" })).toBeEnabled();
      expect(screen.queryByText("Denunciar")).toBeNull();
      expect(screen.queryByText("Não interessado")).toBeNull();
    });

    it("asks for confirmation and deletes the own Recorda from the feed", async () => {
      const deleteRecorda = jest.spyOn(feedService, "deleteRecorda").mockResolvedValue(undefined);
      renderScreen(viewer);

      pressMoreOn(ownRecorda);
      fireEvent.press(
        within(screen.getByTestId("recorda-card-menu")).getByRole("button", { name: "Excluir" })
      );

      expect(screen.getByText("Excluir Recorda?")).toBeTruthy();
      expect(deleteRecorda).not.toHaveBeenCalled();
      expect(screen.queryByTestId("recorda-card-menu")).toBeNull();
      expect(mockNavigate).not.toHaveBeenCalled();

      fireEvent.press(screen.getByTestId("delete-recorda-confirm"));

      await waitFor(() => expect(deleteRecorda).toHaveBeenCalledWith(ownRecorda.recorda_id));
      await waitFor(() =>
        expect(screen.queryByTestId(`feed-post-${ownRecorda.recorda_id}`)).toBeNull()
      );
      expect(screen.getByTestId(`feed-post-${otherRecorda.recorda_id}`)).toBeTruthy();
    });

    it("keeps the Recorda when the user cancels the confirmation", async () => {
      const deleteRecorda = jest.spyOn(feedService, "deleteRecorda").mockResolvedValue(undefined);
      renderScreen(viewer);

      pressMoreOn(ownRecorda);
      fireEvent.press(
        within(screen.getByTestId("recorda-card-menu")).getByRole("button", { name: "Excluir" })
      );
      fireEvent.press(screen.getByRole("button", { name: "Cancelar" }));

      expect(deleteRecorda).not.toHaveBeenCalled();
      expect(screen.getByTestId(`feed-post-${ownRecorda.recorda_id}`)).toBeTruthy();
    });

    it("shows an error and keeps the Recorda when the delete fails", async () => {
      jest.spyOn(feedService, "deleteRecorda").mockRejectedValue(new Error("offline"));
      renderScreen(viewer);

      pressMoreOn(ownRecorda);
      fireEvent.press(
        within(screen.getByTestId("recorda-card-menu")).getByRole("button", { name: "Excluir" })
      );
      fireEvent.press(screen.getByTestId("delete-recorda-confirm"));

      expect(
        await screen.findByText("Não foi possível excluir a Recorda. Tente novamente.")
      ).toBeTruthy();
      expect(screen.getByTestId(`feed-post-${ownRecorda.recorda_id}`)).toBeTruthy();
    });

    it("offers no report while the signed-in user is unknown", () => {
      renderScreen();

      for (const item of [ownRecorda, otherRecorda]) {
        const more = within(screen.getByTestId(`feed-post-${item.recorda_id}`)).getByLabelText(
          "Mais opções"
        );
        expect(more).toBeDisabled();
        fireEvent.press(more);
      }

      expect(screen.queryByTestId("recorda-card-menu")).toBeNull();
      expect(screen.queryByText("Denunciar")).toBeNull();
    });
  });

  describe("Para Você tab (general feed)", () => {
    it("is the first tab, selected by default, and enables only the general query", () => {
      renderScreen();

      const [first, second] = screen.getAllByRole("tab");

      expect(screen.getByTestId("feed-screen")).toBeTruthy();
      expect(first).toBeSelected();
      expect(within(first).getByText("Para Você")).toBeTruthy();
      expect(within(second).getByText("Seguindo")).toBeTruthy();
      expect(mockedUseGeneralFeed).toHaveBeenLastCalledWith(true);
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(false);
    });

    it("shows a loading state while the general feed is pending", () => {
      renderScreen();

      expect(screen.getByText("Carregando feed...")).toBeTruthy();
      expect(screen.queryByTestId(/feed-post-/)).toBeNull();
    });

    it("renders the general Recorda cards", () => {
      mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
      renderScreen();

      expect(screen.getByTestId("general-feed-list")).toBeTruthy();
      expect(within(screen.getByTestId("feed-post-general-1")).getByText("Ocean")).toBeTruthy();
      expect(within(screen.getByTestId("feed-post-general-2")).getByText("Highway")).toBeTruthy();
    });

    it("sends a like from the general feed to the API", async () => {
      const recordaId = "11111111-1111-4111-8111-111111111111";
      const setRecordaLike = jest
        .spyOn(feedService, "setRecordaLike")
        .mockResolvedValue({ is_liked: true, likes_count: 1 });
      mockGeneral(
        successResult(
          { items: [buildItem({ likes_count: 0, recorda_id: recordaId })], next_cursor: null },
          false,
          generalHandlers
        )
      );
      renderScreen();

      fireEvent.press(screen.getByTestId(`like-button-${recordaId}`));

      await waitFor(() => expect(setRecordaLike).toHaveBeenCalledWith(recordaId, true));
    });

    it("renders followed and discovery authors through the same card with no distinction", () => {
      mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
      renderScreen();

      const cards = screen.getAllByTestId(/^feed-post-/);

      expect(cards).toHaveLength(2);
      for (const card of cards) {
        expect(
          within(card).queryByText(/descobr|discover|sugerid|suggest|seguindo|following/i)
        ).toBeNull();
      }
    });

    it("shows the general empty state when the general feed has no items", () => {
      mockGeneral(successResult({ items: [], next_cursor: null }, false, generalHandlers));
      renderScreen();

      expect(screen.getByTestId("feed-general-empty-state")).toBeTruthy();
      expect(screen.queryByTestId("feed-following-empty-state")).toBeNull();
    });

    it("shows an error state and retries the general feed", () => {
      mockGeneral(errorResult(generalHandlers));
      renderScreen();

      expect(screen.getByText("Não foi possível carregar o feed. Tente novamente.")).toBeTruthy();
      fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));

      expect(mockGeneralRefetch).toHaveBeenCalledTimes(1);
      expect(mockRefetch).not.toHaveBeenCalled();
    });

    it("offers retry when refresh fails while existing Recordas remain visible", () => {
      mockGeneral({
        ...successResult(GENERAL_PAGE, false, generalHandlers),
        isError: true,
        isSuccess: false
      });
      renderScreen();

      expect(screen.getByTestId("feed-post-general-1")).toBeTruthy();
      expect(screen.getByText("Não foi possível carregar o feed. Tente novamente.")).toBeTruthy();
      fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));

      expect(mockGeneralRefetch).toHaveBeenCalledTimes(1);
    });

    it("loads the next general page when the list reaches the end", () => {
      mockGeneral(
        successResult({ ...GENERAL_PAGE, next_cursor: "next-page" }, true, generalHandlers)
      );
      renderScreen();

      fireEvent(screen.getByTestId("general-feed-list"), "endReached");

      expect(mockGeneralFetchNextPage).toHaveBeenCalledTimes(1);
      expect(mockFetchNextPage).not.toHaveBeenCalled();
    });

    it("does not load another page while refreshing", () => {
      mockGeneral({
        ...successResult({ ...GENERAL_PAGE, next_cursor: "next-page" }, true, generalHandlers),
        isFetching: true,
        isRefetching: true
      });
      renderScreen();

      fireEvent(screen.getByTestId("general-feed-list"), "endReached");

      expect(mockGeneralFetchNextPage).not.toHaveBeenCalled();
    });

    it("keeps the pull-to-refresh spinner hidden during background refetches", () => {
      mockGeneral({
        ...successResult(GENERAL_PAGE, false, generalHandlers),
        isFetching: true,
        isRefetching: true
      });
      renderScreen();

      expect(screen.getByTestId("general-feed-list").props.refreshing).toBe(false);
    });

    it("shows the spinner only while a pull refresh is in flight", async () => {
      let finishRefetch!: () => void;
      mockGeneralRefetch.mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finishRefetch = resolve;
        })
      );
      mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
      renderScreen();

      fireEvent(screen.getByTestId("general-feed-list"), "refresh");
      expect(screen.getByTestId("general-feed-list").props.refreshing).toBe(true);

      await act(async () => finishRefetch());
      expect(screen.getByTestId("general-feed-list").props.refreshing).toBe(false);
    });

    it("refreshes the general feed with a pull gesture, including when empty", () => {
      mockGeneral(successResult({ items: [], next_cursor: null }, false, generalHandlers));
      renderScreen();

      fireEvent(screen.getByTestId("general-feed-list"), "refresh");

      expect(mockGeneralRefetch).toHaveBeenCalledTimes(1);
    });

    it("opens nothing when a general post is tapped: the Feed is the Recorda's screen", () => {
      mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
      renderScreen();

      fireEvent.press(screen.getByTestId("feed-post-general-2"));

      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it("opens the author's profile, not the Recorda, from a general card", () => {
      mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
      renderScreen();

      fireEvent.press(screen.getByLabelText("Abrir perfil de maria.silva"));

      expect(mockNavigate).toHaveBeenCalledWith("UserProfile", { userId: "user-a" }, { pop: true });
      expect(mockNavigate).not.toHaveBeenCalledWith("PublishedRecorda", expect.anything());
    });
  });

  describe("tab switching", () => {
    it("keeps both lists mounted and retains their scroll and media instances", () => {
      const generalItem = buildItem({ media_type: "VIDEO", recorda_id: "general-video" });
      const followingItem = buildItem({ media_type: "VIDEO", recorda_id: "following-video" });
      mockGeneral(successResult({ ...GENERAL_PAGE, items: [generalItem] }, false, generalHandlers));
      mockFollowing(successResult({ ...FEED_PAGE, items: [followingItem] }));
      renderScreen();

      // A video's player only mounts once its card has been focused.
      const focus = (listId: string, item: FeedItem) =>
        fireEvent(screen.getByTestId(listId), "viewableItemsChanged", {
          changed: [],
          viewableItems: [{ index: 0, isViewable: true, item: asEntry(item), key: item.recorda_id }]
        });

      const generalList = screen.getByTestId("general-feed-list");
      focus("general-feed-list", generalItem);
      const generalVideo = within(screen.getByTestId("feed-post-general-video")).getByTestId(
        "mock-video-view"
      );
      const { width } = Dimensions.get("window");
      fireEvent.press(screen.getByRole("tab", { name: "Seguindo" }));
      fireEvent(screen.getByTestId("feed-pager"), "momentumScrollEnd", {
        nativeEvent: { contentOffset: { x: width } }
      });
      const followingList = screen.getByTestId("following-feed-list");
      focus("following-feed-list", followingItem);
      const followingVideo = within(screen.getByTestId("feed-post-following-video")).getByTestId(
        "mock-video-view"
      );
      fireEvent.press(screen.getByRole("tab", { name: "Para Você" }));
      fireEvent(screen.getByTestId("feed-pager"), "momentumScrollEnd", {
        nativeEvent: { contentOffset: { x: 0 } }
      });

      expect(screen.getByTestId("general-feed-list")).toBe(generalList);
      expect(
        within(screen.getByTestId("feed-post-general-video")).getByTestId("mock-video-view")
      ).toBe(generalVideo);
      expect(screen.getByTestId("following-feed-list", { includeHiddenElements: true })).toBe(
        followingList
      );
      expect(
        within(
          screen.getByTestId("feed-post-following-video", { includeHiddenElements: true })
        ).getByTestId("mock-video-view", { includeHiddenElements: true })
      ).toBe(followingVideo);
    });

    it("focuses the copy of a Recorda in the tab brought to the front", () => {
      const video = buildItem({ media_type: "VIDEO", recorda_id: "shared-video" });
      mockGeneral(successResult({ ...GENERAL_PAGE, items: [video] }, false, generalHandlers));
      mockFollowing(successResult({ ...FEED_PAGE, items: [video] }));
      renderScreen();
      const focus = (listId: string) =>
        fireEvent(
          screen.getByTestId(listId, { includeHiddenElements: true }),
          "viewableItemsChanged",
          {
            changed: [],
            viewableItems: [
              { index: 0, isViewable: true, item: asEntry(video), key: video.recorda_id }
            ]
          }
        );
      const videoIn = (panelId: string) =>
        within(screen.getByTestId(panelId, { includeHiddenElements: true })).queryAllByTestId(
          "mock-video-view",
          { includeHiddenElements: true }
        );

      focus("general-feed-list");
      focus("following-feed-list");
      expect(videoIn("general-feed-panel")).toHaveLength(1);
      expect(videoIn("following-feed-panel")).toHaveLength(0);

      const { width } = Dimensions.get("window");
      fireEvent.press(screen.getByRole("tab", { name: "Seguindo" }));
      fireEvent(screen.getByTestId("feed-pager"), "momentumScrollEnd", {
        nativeEvent: { contentOffset: { x: width } }
      });

      expect(videoIn("following-feed-panel")).toHaveLength(1);
    });

    it("enables only the query of the active tab", () => {
      renderScreen();

      switchTab("Seguindo");

      expect(screen.getByRole("tab", { name: "Seguindo" })).toBeSelected();
      expect(mockedUseGeneralFeed).toHaveBeenLastCalledWith(false);
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(true);

      switchTab("Para Você");

      expect(screen.getByRole("tab", { name: "Para Você" })).toBeSelected();
      expect(mockedUseGeneralFeed).toHaveBeenLastCalledWith(true);
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(false);
    });

    it("highlights a tapped tab at once but switches feeds only when the pager settles", () => {
      renderScreen();

      fireEvent.press(screen.getByRole("tab", { name: "Seguindo" }));
      expect(screen.getByRole("tab", { name: "Seguindo" })).toBeSelected();
      // Nothing else re-renders while the pager is scrolling.
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(false);

      fireEvent(screen.getByTestId("feed-pager"), "momentumScrollEnd", {
        nativeEvent: { contentOffset: { x: Dimensions.get("window").width } }
      });
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(true);
      expect(mockedUseGeneralFeed).toHaveBeenLastCalledWith(false);
    });

    it("switches tabs by swiping the pager sideways", () => {
      renderScreen();
      const pager = screen.getByTestId("feed-pager");
      const { width } = Dimensions.get("window");

      fireEvent(pager, "scrollBeginDrag");
      expect(mockedUseGeneralFeed).toHaveBeenLastCalledWith(true);
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(true);

      fireEvent(pager, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: width } } });
      expect(screen.getByRole("tab", { name: "Seguindo" })).toBeSelected();
      expect(mockedUseGeneralFeed).toHaveBeenLastCalledWith(false);
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(true);

      fireEvent(pager, "scrollBeginDrag");
      fireEvent(pager, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 0 } } });
      expect(screen.getByRole("tab", { name: "Para Você" })).toBeSelected();
    });

    it("shows each tab's own list", () => {
      mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
      mockFollowing(successResult(FEED_PAGE));
      renderScreen();

      expect(screen.getByTestId("feed-post-general-1")).toBeTruthy();
      expect(screen.queryByTestId("feed-post-recorda-1")).toBeNull();

      switchTab("Seguindo");

      expect(screen.getByTestId("feed-post-recorda-1")).toBeTruthy();
      expect(screen.queryByTestId("feed-post-general-1")).toBeNull();
    });
  });

  describe("Seguindo tab (following feed)", () => {
    it("shows a loading state while the following feed is pending", () => {
      renderScreen();

      switchTab("Seguindo");

      expect(screen.getByRole("tab", { name: "Seguindo" })).toBeSelected();
      expect(mockedUseFollowingFeed).toHaveBeenLastCalledWith(true);
      expect(screen.getByText("Carregando feed...")).toBeTruthy();
    });

    it("renders the fetched Recorda cards for the Seguindo tab", () => {
      mockFollowing(successResult(FEED_PAGE));
      renderScreen();

      switchTab("Seguindo");

      const post = within(screen.getByTestId("feed-post-recorda-1"));
      expect(post.getByLabelText("Abrir perfil de lucas_almeida")).toBeTruthy();
      expect(post.getByText("The Edge")).toBeTruthy();
    });

    it("shows the empty state when the following feed has no items", () => {
      mockFollowing(successResult({ items: [], next_cursor: null }));
      renderScreen();

      switchTab("Seguindo");

      expect(screen.getByTestId("feed-following-empty-state")).toBeTruthy();
    });

    it("shows an error state and retries when the following feed request fails", () => {
      mockFollowing(errorResult());
      renderScreen();

      switchTab("Seguindo");

      expect(screen.getByText("Não foi possível carregar o feed. Tente novamente.")).toBeTruthy();
      fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));
      expect(mockRefetch).toHaveBeenCalledTimes(1);
      expect(mockGeneralRefetch).not.toHaveBeenCalled();
    });

    it("loads the next page when the list reaches the end", () => {
      mockFollowing(successResult({ ...FEED_PAGE, next_cursor: "next-page" }, true));
      renderScreen();

      switchTab("Seguindo");
      fireEvent(screen.getByTestId("following-feed-list"), "endReached");

      expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
      expect(mockGeneralFetchNextPage).not.toHaveBeenCalled();
    });

    it("refreshes the following feed with a pull gesture", () => {
      mockFollowing(successResult(FEED_PAGE));
      renderScreen();

      switchTab("Seguindo");
      fireEvent(screen.getByTestId("following-feed-list"), "refresh");

      expect(mockRefetch).toHaveBeenCalledTimes(1);
    });

    it("opens nothing when a following post is tapped: the Feed is the Recorda's screen", () => {
      mockFollowing(successResult(FEED_PAGE));
      renderScreen();
      switchTab("Seguindo");

      fireEvent.press(screen.getByTestId("feed-post-recorda-1"));

      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it("opens the author's profile, not the Recorda, from a following card", () => {
      mockFollowing(successResult(FEED_PAGE));
      renderScreen();

      switchTab("Seguindo");
      fireEvent.press(screen.getByLabelText("Abrir perfil de lucas_almeida"));

      expect(mockNavigate).toHaveBeenCalledWith("UserProfile", { userId: "user-1" }, { pop: true });
      expect(mockNavigate).not.toHaveBeenCalledWith("PublishedRecorda", expect.anything());
    });
  });

  it("shows today's theme under the tabs and opens the camera from it", async () => {
    jest
      .spyOn(dailyThemeService, "getToday")
      .mockResolvedValue({ day: "2026-12-04", theme_id: "t-1", title: "Saudade" });
    renderScreen();

    const bar = await screen.findByTestId("feed-today-theme");
    expect(bar).toHaveTextContent(/Tema de hoje: Saudade/);
    expect(within(bar).getByText("Registrar")).toBeTruthy();

    fireEvent.press(screen.getByRole("button", { name: "Tema do dia: Saudade" }));

    expect(mockNavigate).toHaveBeenCalledWith("Creation");
  });

  it("has no theme row on a day without a theme", async () => {
    const getToday = jest
      .spyOn(dailyThemeService, "getToday")
      .mockRejectedValue(new ApiError("not_found", "Not found", 404, null));
    renderScreen();

    await waitFor(() => expect(getToday).toHaveBeenCalled());
    expect(screen.queryByTestId("feed-today-theme")).toBeNull();
  });

  it("puts the trend of the week in the header and opens the builder from it", async () => {
    jest
      .spyOn(trendService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend({ my_response_id: null, trend_id: "trend-9" }));
    renderScreen();

    const button = await screen.findByTestId("feed-trend-button");
    expect(within(button).getByText("Fazer trend")).toBeTruthy();
    fireEvent.press(button);

    expect(mockNavigate).toHaveBeenCalledWith("TrendBuild", { trendId: "trend-9" });
  });

  it("opens the trend page from the header once the trend is made", async () => {
    jest
      .spyOn(trendService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend({ my_response_id: "mine-1", trend_id: "trend-9" }));
    renderScreen();

    const button = await screen.findByTestId("feed-trend-button");
    expect(within(button).getByText("Trend")).toBeTruthy();
    fireEvent.press(button);

    expect(mockNavigate).toHaveBeenCalledWith("TrendPage", { trendId: "trend-9" });
  });

  it("has no trend button when trends are off", async () => {
    const getCurrentTrend = jest
      .spyOn(trendService, "getCurrentTrend")
      .mockRejectedValue(new ApiError("not_found", "Not found", 404, null));
    renderScreen();

    await waitFor(() => expect(getCurrentTrend).toHaveBeenCalled());
    expect(screen.queryByTestId("feed-trend-button")).toBeNull();
  });

  it("leaves search to its own tab: the header has no search button", () => {
    renderScreen();

    expect(screen.queryByTestId("feed-search-button")).toBeNull();
    expect(screen.getByTestId("feed-notifications-button")).toBeTruthy();
  });

  it("leaves the bottom tab bar to the tab navigator", () => {
    renderScreen();

    // MainTabs renders the bar once, outside the tab screens.
    for (const tab of ["camera", "feed", "profile"]) {
      expect(screen.queryByTestId(`tab-bar-${tab}`)).toBeNull();
    }
  });

  it("shows the unread badge on the bell and opens the notifications screen", () => {
    renderScreen();

    expect(screen.getByTestId("feed-notifications-badge")).toHaveTextContent("3");

    fireEvent.press(screen.getByTestId("feed-notifications-button"));

    expect(mockNavigate).toHaveBeenCalledWith("Notifications");
  });

  it("offers no sharing in the Feed: only the author's own Recorda can be shared", () => {
    mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
    renderScreen();

    expect(
      within(screen.getByTestId("feed-post-general-1")).queryByLabelText("Compartilhar")
    ).toBeNull();
  });

  it("shows the pagination error footer and retries when the next-page fetch fails", () => {
    mockGeneral({
      ...successResult({ ...GENERAL_PAGE, next_cursor: "next" }, true, generalHandlers),
      isError: true,
      isFetchNextPageError: true,
      isFetchingNextPage: false,
      isSuccess: false
    } as ReturnType<typeof successResult>);
    renderScreen();

    expect(screen.getByText("Não foi possível carregar mais Recordas.")).toBeTruthy();
    expect(screen.queryByText("Não foi possível carregar o feed. Tente novamente.")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(mockGeneralFetchNextPage).toHaveBeenCalledTimes(1);
  });

  // US16: o card em foco durante o scroll assume o áudio.
  describe("preview autoplay", () => {
    const withPreview = [
      buildItem({ recorda_id: "recorda-1", song_preview_url: "https://cdn.example.com/a.mp3" }),
      buildItem({ recorda_id: "recorda-2", song_preview_url: "https://cdn.example.com/b.mp3" })
    ];

    function scrollEvent() {
      return {
        nativeEvent: {
          contentInset: { bottom: 0, left: 0, right: 0, top: 0 },
          contentOffset: { x: 0, y: 0 },
          contentSize: { height: 2000, width: 400 },
          layoutMeasurement: { height: 800, width: 400 },
          velocity: { x: 0, y: 0 },
          zoomScale: 1
        }
      };
    }

    function viewable(item: FeedItem, index: number) {
      return {
        changed: [],
        viewableItems: [{ index, isViewable: true, item: asEntry(item), key: item.recorda_id }]
      };
    }

    it("plays the preview of the card that comes into view", () => {
      mockGeneral(successResult({ items: withPreview, next_cursor: null }, false, generalHandlers));
      renderScreen();

      fireEvent(
        screen.getByTestId("general-feed-list"),
        "viewableItemsChanged",
        viewable(withPreview[0], 0)
      );

      expect(mockAudioPlayer.replace).toHaveBeenCalledWith("https://cdn.example.com/a.mp3");
      expect(mockAudioPlayer.play).toHaveBeenCalled();
    });

    it("hands the audio over when the next card takes focus", () => {
      mockGeneral(successResult({ items: withPreview, next_cursor: null }, false, generalHandlers));
      renderScreen();
      const list = screen.getByTestId("general-feed-list");

      fireEvent(list, "viewableItemsChanged", viewable(withPreview[0], 0));
      fireEvent(list, "viewableItemsChanged", viewable(withPreview[1], 1));

      expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/b.mp3");
    });

    it("prefetches the comments of the post coming into view and the next two, mid-scroll", () => {
      const getComments = jest.spyOn(feedService, "getComments").mockResolvedValue([]);
      const items = ["recorda-1", "recorda-2", "recorda-3", "recorda-4"].map((id) =>
        buildItem({ recorda_id: id })
      );
      mockGeneral(successResult({ items, next_cursor: null }, false, generalHandlers));
      renderScreen();
      const list = screen.getByTestId("general-feed-list");

      // Still dragging: nothing is focused yet, but the comments are already on their way.
      fireEvent(list, "scrollBeginDrag", scrollEvent());
      fireEvent(list, "viewableItemsChanged", viewable(items[1], 1));

      const fetched = getComments.mock.calls.map(([id]) => id);
      expect(fetched).toEqual(expect.arrayContaining(["recorda-2", "recorda-3", "recorda-4"]));
      expect(fetched).not.toContain("recorda-1");
    });

    it("waits for the scroll to settle before handing the audio over", () => {
      mockGeneral(successResult({ items: withPreview, next_cursor: null }, false, generalHandlers));
      renderScreen();
      const list = screen.getByTestId("general-feed-list");

      fireEvent(list, "viewableItemsChanged", viewable(withPreview[0], 0));
      mockAudioPlayer.replace.mockClear();

      fireEvent(list, "scrollBeginDrag", scrollEvent());
      fireEvent(list, "viewableItemsChanged", viewable(withPreview[1], 1));
      expect(mockAudioPlayer.replace).not.toHaveBeenCalled();

      fireEvent(list, "scrollEndDrag", scrollEvent());
      fireEvent(list, "momentumScrollBegin", scrollEvent());
      fireEvent(list, "momentumScrollEnd", scrollEvent());
      expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/b.mp3");
    });

    it("settles a scroll released without momentum", () => {
      // React act caches setImmediate; faking it can stall async cleanup on Node 22.
      jest.useFakeTimers({ doNotFake: ["setImmediate"] });
      try {
        mockGeneral(
          successResult({ items: withPreview, next_cursor: null }, false, generalHandlers)
        );
        renderScreen();
        const list = screen.getByTestId("general-feed-list");

        fireEvent(list, "scrollBeginDrag", scrollEvent());
        fireEvent(list, "viewableItemsChanged", viewable(withPreview[1], 1));
        fireEvent(list, "scrollEndDrag", scrollEvent());
        expect(mockAudioPlayer.replace).not.toHaveBeenCalled();

        act(() => {
          jest.advanceTimersByTime(100);
        });
        expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/b.mp3");
      } finally {
        jest.useRealTimers();
      }
    });

    it("settles a fling stopped by a tap, which sends no end event", () => {
      jest.useFakeTimers({ doNotFake: ["setImmediate"] });
      try {
        mockGeneral(
          successResult({ items: withPreview, next_cursor: null }, false, generalHandlers)
        );
        renderScreen();
        const list = screen.getByTestId("general-feed-list");

        fireEvent(list, "scrollBeginDrag", scrollEvent());
        fireEvent(list, "scrollEndDrag", scrollEvent());
        fireEvent(list, "momentumScrollBegin", scrollEvent());
        fireEvent(list, "scroll", scrollEvent());
        fireEvent(list, "viewableItemsChanged", viewable(withPreview[1], 1));
        // A tap stops the fling here: no momentumScrollEnd ever arrives.
        expect(mockAudioPlayer.replace).not.toHaveBeenCalled();

        act(() => {
          jest.advanceTimersByTime(300);
        });
        expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/b.mp3");
      } finally {
        jest.useRealTimers();
      }
    });

    it("doesn't treat a finger resting mid-drag as a settled list", () => {
      jest.useFakeTimers({ doNotFake: ["setImmediate"] });
      try {
        mockGeneral(
          successResult({ items: withPreview, next_cursor: null }, false, generalHandlers)
        );
        renderScreen();
        const list = screen.getByTestId("general-feed-list");

        fireEvent(list, "scrollBeginDrag", scrollEvent());
        fireEvent(list, "scroll", scrollEvent());
        fireEvent(list, "viewableItemsChanged", viewable(withPreview[1], 1));
        act(() => {
          jest.advanceTimersByTime(1000);
        });

        expect(mockAudioPlayer.replace).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    it("shows a trend post in the timeline and silences the song when it takes focus", () => {
      const trendEntry = {
        kind: "TREND_RESPONSE" as const,
        trend_response: buildTrendResponse()
      };
      mockGeneral(
        successResult(
          { items: [withPreview[0], trendEntry] as unknown as FeedItem[], next_cursor: null },
          false,
          generalHandlers
        )
      );
      renderScreen();
      const list = screen.getByTestId("general-feed-list");

      expect(screen.getByTestId("trend-post-resp-1")).toBeTruthy();
      fireEvent(list, "viewableItemsChanged", viewable(withPreview[0], 0));
      expect(mockAudioPlayer.play).toHaveBeenCalled();

      fireEvent(list, "viewableItemsChanged", {
        changed: [],
        viewableItems: [{ index: 1, isViewable: true, item: trendEntry, key: "trend:resp-1" }]
      });
      expect(mockAudioPlayer.pause).toHaveBeenCalled();

      fireEvent.press(screen.getByTestId("trend-post-join"));
      expect(mockNavigate).toHaveBeenCalledWith(
        "TrendBuild",
        expect.objectContaining({ trendId: "trend-1", viaResponseId: "resp-1" })
      );
    });

    it("stays silent when the focused card has no preview", () => {
      const silent = buildItem({ recorda_id: "recorda-9" });
      mockGeneral(successResult({ items: [silent], next_cursor: null }, false, generalHandlers));
      renderScreen();

      fireEvent(
        screen.getByTestId("general-feed-list"),
        "viewableItemsChanged",
        viewable(silent, 0)
      );

      expect(mockAudioPlayer.replace).not.toHaveBeenCalled();
    });

    // O painel inativo segue montado (opacity 0), então sua lista também dispara
    // viewability: ela não pode roubar o áudio da aba que está na frente.
    it("ignores the hidden tab list", () => {
      mockGeneral(successResult({ items: withPreview, next_cursor: null }, false, generalHandlers));
      mockFollowing(successResult({ items: withPreview, next_cursor: null }));
      renderScreen();

      // Monta o painel de Seguindo e volta para Para Você: os dois ficam
      // montados, mas só o da frente pode assumir o áudio.
      switchTab("Seguindo");
      switchTab("Para Você");
      mockAudioPlayer.replace.mockClear();

      fireEvent(
        screen.getByTestId("following-feed-list", { includeHiddenElements: true }),
        "viewableItemsChanged",
        viewable(withPreview[1], 1)
      );

      expect(mockAudioPlayer.replace).not.toHaveBeenCalled();
    });

    it("synchronizes audio preview once a tapped tab switch settles", () => {
      mockGeneral(successResult({ items: withPreview, next_cursor: null }, false, generalHandlers));
      mockFollowing(successResult({ items: withPreview, next_cursor: null }));
      renderScreen();
      const { width } = Dimensions.get("window");
      // What iOS reports when the programmatic pager scroll finishes.
      const settlePager = (page: number) =>
        fireEvent(screen.getByTestId("feed-pager"), "momentumScrollEnd", {
          nativeEvent: { contentOffset: { x: page * width } }
        });

      // Card 0 on general feed takes focus:
      fireEvent(
        screen.getByTestId("general-feed-list"),
        "viewableItemsChanged",
        viewable(withPreview[0], 0)
      );
      expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/a.mp3");

      // Switch to Following tab before it has any focused card: nothing changes while
      // the pager is still scrolling, the handover happens when it settles.
      mockAudioPlayer.pause.mockClear();
      fireEvent.press(screen.getByRole("tab", { name: "Seguindo" }));
      expect(screen.getByRole("tab", { name: "Seguindo" })).toBeSelected();
      expect(mockAudioPlayer.pause).not.toHaveBeenCalled();
      settlePager(1);
      expect(mockAudioPlayer.pause).toHaveBeenCalled();

      // Card 1 on following feed takes focus:
      fireEvent(
        screen.getByTestId("following-feed-list"),
        "viewableItemsChanged",
        viewable(withPreview[1], 1)
      );
      expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/b.mp3");

      // Switch back to Para Você: card 0 resumes as soon as the pager settles
      fireEvent.press(screen.getByRole("tab", { name: "Para Você" }));
      expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/b.mp3");
      settlePager(0);
      expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/a.mp3");
    });

    it("still hands the audio over if the tapped tab's scroll never reports settling", () => {
      jest.useFakeTimers({ doNotFake: ["setImmediate"] });
      try {
        mockGeneral(
          successResult({ items: withPreview, next_cursor: null }, false, generalHandlers)
        );
        mockFollowing(successResult({ items: withPreview, next_cursor: null }));
        renderScreen();

        fireEvent.press(screen.getByRole("tab", { name: "Seguindo" }));
        // Still hidden from accessibility until the pager settles on it.
        fireEvent(
          screen.getByTestId("following-feed-list", { includeHiddenElements: true }),
          "viewableItemsChanged",
          viewable(withPreview[1], 1)
        );
        expect(mockAudioPlayer.replace).not.toHaveBeenCalled();

        act(() => {
          jest.advanceTimersByTime(500);
        });
        expect(mockAudioPlayer.replace).toHaveBeenLastCalledWith("https://cdn.example.com/b.mp3");
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe("pressing Home while on the Feed", () => {
    const pressHome = () => act(() => mockTabPressListeners.forEach((listener) => listener()));

    beforeEach(() => {
      mockFeedFocused = true;
      mockFollowing(successResult(FEED_PAGE));
      mockGeneral(successResult(GENERAL_PAGE, false, generalHandlers));
    });

    it("refreshes the feed when it already shows the first post", () => {
      renderScreen();

      pressHome();

      expect(mockGeneralRefetch).toHaveBeenCalled();
    });

    it("goes back to the first post when scrolled down, without refreshing", () => {
      const scrollToOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
      renderScreen();
      fireEvent(screen.getByTestId("general-feed-list"), "viewableItemsChanged", {
        changed: [],
        viewableItems: [
          { index: 1, isViewable: true, item: asEntry(GENERAL_PAGE.items[1]), key: "general-2" }
        ]
      });

      pressHome();

      expect(scrollToOffset).toHaveBeenCalledWith({ animated: true, offset: 0 });
      expect(mockGeneralRefetch).not.toHaveBeenCalled();
      scrollToOffset.mockRestore();
    });

    it("does nothing itself when another screen of the tab is on top", () => {
      mockFeedFocused = false;
      renderScreen();

      pressHome();

      expect(mockGeneralRefetch).not.toHaveBeenCalled();
    });
  });
});
