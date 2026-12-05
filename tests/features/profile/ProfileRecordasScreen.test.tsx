import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";

import { ToastProvider } from "@/components/ui";
import { FeedProvider } from "@/features/feed";
import * as CardExport from "@/features/share/services/cardExport";
import { feedService } from "@/features/feed/services/feedService";
import { FeedAudioProvider } from "@/features/feed/state/FeedAudioContext";
import type { RecordaDetailResponse } from "@/features/feed/types";
import { useProfileRecordas } from "@/features/profile/hooks/useProfileRecordas";
import { ProfileRecordasScreen } from "@/features/profile/screens/ProfileRecordasScreen";
import type { RecordaGridItem } from "@/features/profile/types";
import { i18n } from "@/i18n";

const mockNavigate = jest.fn();
let mockParams: { recordaId: string; userId: string; username?: string } = {
  recordaId: "r2",
  userId: "me"
};

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: mockNavigate }),
  useRoute: () => ({ params: mockParams })
}));
jest.mock("@/features/auth/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ user_id: "me" })
}));
jest.mock("@/features/profile/hooks/useProfileRecordas", () => ({
  useProfileRecordas: jest.fn()
}));

function gridItem(id: string): RecordaGridItem {
  return {
    created_at: "2026-01-01T12:00:00Z",
    media_type: "PHOTO",
    media_url: `https://cdn.example.com/${id}.jpg`,
    recorda_id: id,
    song_artist_name: "Artist",
    song_cover_url: "",
    song_title: "Song"
  };
}

function detail(id: string, authorId = mockParams.userId): RecordaDetailResponse {
  return {
    author: { avatar_url: null, user_id: authorId, username: "eu" },
    created_at: "2026-01-01T12:00:00Z",
    deezer_track_id: "1",
    description: `Lembrança ${id}`,
    is_liked: false,
    likes_count: 2,
    media_type: "PHOTO",
    media_url: `https://cdn.example.com/${id}.jpg`,
    recorda_id: id,
    song_artist_name: "Artist",
    song_cover_url: "https://cdn.example.com/cover.jpg",
    song_preview_url: null,
    song_title: `Song ${id}`
  };
}

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <FeedProvider>
          <FeedAudioProvider>
            <ToastProvider>
              <ProfileRecordasScreen />
            </ToastProvider>
          </FeedAudioProvider>
        </FeedProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}

let getRecordaById: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { recordaId: "r2", userId: "me" };
  jest.mocked(useProfileRecordas).mockReturnValue({
    data: { pageParams: [null], pages: [{ items: ["r1", "r2", "r3", "r4"].map(gridItem) }] },
    hasNextPage: false,
    isError: false,
    isFetchingNextPage: false
  } as unknown as ReturnType<typeof useProfileRecordas>);
  getRecordaById = jest
    .spyOn(feedService, "getRecordaById")
    .mockImplementation(async (id) => detail(id));
});

afterEach(() => jest.restoreAllMocks());

it("opens all the user's Recordas as a Feed, at the one tapped in the grid", async () => {
  renderScreen();

  expect(screen.getByTestId("profile-recordas-list")).toHaveProp("initialScrollIndex", 1);
  expect(await screen.findByTestId("feed-post-r2")).toBeTruthy();
  // The page on screen and the next load; the rest waits for a swipe.
  const loaded = getRecordaById.mock.calls.map(([id]) => id);
  expect(loaded).toEqual(expect.arrayContaining(["r2", "r3"]));
  expect(loaded).not.toContain("r4");
});

it("can share the user's own Recorda from its page", async () => {
  renderScreen();

  fireEvent.press(await screen.findByTestId("feed-share-button-r2"));

  expect(mockNavigate).toHaveBeenCalledWith("ShareCard", {
    artistName: "Artist",
    coverUrl: "https://cdn.example.com/cover.jpg",
    description: "Lembrança r2",
    mediaUri: "https://cdn.example.com/r2.jpg",
    mediaType: "photo",
    songTitle: "Song r2"
  });
});

it("shows someone else's Recordas without sharing, offering a report instead", async () => {
  mockParams = { recordaId: "r2", userId: "lucas", username: "lucas_almeida" };
  renderScreen();

  expect(await screen.findByTestId("feed-post-r2")).toBeTruthy();
  expect(screen.getByText("Recordas de @lucas_almeida")).toBeTruthy();
  expect(screen.queryByTestId("feed-share-button-r2")).toBeNull();
  fireEvent.press(screen.getAllByRole("button", { name: "Mais opções" })[0]);
  expect(screen.getByRole("button", { name: "Denunciar" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Excluir" })).toBeNull();
});

it("opens the comments of the Recorda on screen in a sheet", async () => {
  jest.spyOn(feedService, "getComments").mockResolvedValue([]);
  renderScreen();

  fireEvent.press(await screen.findByTestId("feed-comment-button-r2"));

  expect(await screen.findByTestId("comments-sheet-backdrop")).toBeTruthy();
});

it("deletes the user's own Recorda after confirming", async () => {
  const deleteRecorda = jest.spyOn(feedService, "deleteRecorda").mockResolvedValue(undefined);
  renderScreen();

  await screen.findByTestId("feed-post-r2");
  fireEvent.press(
    within(screen.getByTestId("feed-post-r2")).getByRole("button", { name: "Mais opções" })
  );
  fireEvent.press(screen.getByRole("button", { name: "Excluir" }));
  expect(screen.getByText("Excluir Recorda?")).toBeTruthy();
  fireEvent.press(screen.getAllByRole("button", { name: "Excluir" }).at(-1)!);

  await waitFor(() => expect(deleteRecorda).toHaveBeenCalledWith("r2"));
});

it("offers to try again when a Recorda fails to load", async () => {
  getRecordaById.mockImplementation(async (id) => {
    if (id === "r2") throw new Error("offline");
    return detail(id);
  });
  renderScreen();

  // The details query retries once before it gives up.
  expect(
    await screen.findByRole("button", { name: "Tentar novamente" }, { timeout: 4000 })
  ).toBeTruthy();
});

it("saves the user's own photo to the gallery from the menu, with a toast", async () => {
  const save = jest.spyOn(CardExport, "saveMediaToGallery").mockResolvedValue("saved");
  renderScreen();
  await screen.findByTestId("feed-post-r2");

  fireEvent.press(
    within(screen.getByTestId("feed-post-r2")).getByRole("button", { name: "Mais opções" })
  );
  fireEvent.press(screen.getByRole("button", { name: "Salvar na galeria" }));

  expect(save).toHaveBeenCalledWith("https://cdn.example.com/r2.jpg", "photo");
  expect(await screen.findByText("Salvo na galeria")).toBeTruthy();
});

it("says so when the gallery can't be written to", async () => {
  jest.spyOn(CardExport, "saveMediaToGallery").mockRejectedValue(new Error("disk"));
  renderScreen();
  await screen.findByTestId("feed-post-r2");

  fireEvent.press(
    within(screen.getByTestId("feed-post-r2")).getByRole("button", { name: "Mais opções" })
  );
  fireEvent.press(screen.getByRole("button", { name: "Salvar na galeria" }));

  expect(
    await screen.findByText("Não foi possível salvar na galeria. Tente novamente.")
  ).toBeTruthy();
});

it("offers no gallery save on someone else's Recordas", async () => {
  mockParams = { recordaId: "r2", userId: "lucas", username: "lucas_almeida" };
  renderScreen();
  await screen.findByTestId("feed-post-r2");

  fireEvent.press(screen.getAllByRole("button", { name: "Mais opções" })[0]);

  expect(screen.queryByRole("button", { name: "Salvar na galeria" })).toBeNull();
});
