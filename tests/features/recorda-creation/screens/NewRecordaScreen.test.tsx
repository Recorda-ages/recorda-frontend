import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useEffect } from "react";
import { Alert } from "react-native";

import { AppProviders } from "@/app/providers/AppProviders";
import { dailyThemeService } from "@/features/daily-theme";
import { useFollowing } from "@/features/friends/hooks/useFollowing";
import { useRecordaDraft } from "@/features/recorda-creation/context/RecordaDraftContext";
import { NewRecordaScreen } from "@/features/recorda-creation/screens/NewRecordaScreen";
import type { RecordaDraft } from "@/features/recorda-creation/types";
import { usePublishRecorda } from "@/features/recorda-publish";
import { saveCardToGallery } from "@/features/share/services/cardExport";
import { ApiError } from "@/services/api";

import { mockApplyColorMatrix } from "../../../mocks/photoFilterNative";
import { mockRecordaDraft } from "../../../mocks/recordaDraft";

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockPublish = jest.fn();
const mockRetry = jest.fn();

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate }) };
});
jest.mock("@/features/recorda-publish", () => ({ usePublishRecorda: jest.fn() }));
jest.mock("@/features/share/services/cardExport", () => ({ saveCardToGallery: jest.fn() }));
jest.mock("@/features/auth/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ user_id: "self" })
}));
jest.mock("@/features/friends/hooks/useFollowing", () => ({ useFollowing: jest.fn() }));

const ANA = { avatarUrl: null, displayName: "Ana Souza", id: "friend-ana", username: "ana" };
const BRUNO = { avatarUrl: null, displayName: "Bruno Kato", id: "friend-bruno", username: "bruno" };

function DraftSeeder({ draft }: Readonly<{ draft: RecordaDraft }>) {
  const { setMedia, setSong } = useRecordaDraft();
  useEffect(() => {
    if (draft.media) setMedia(draft.media);
    setSong(draft.song);
  }, [draft, setMedia, setSong]);
  return null;
}

async function renderScreen(draft: RecordaDraft = mockRecordaDraft) {
  render(
    <AppProviders>
      <DraftSeeder draft={draft} />
      <NewRecordaScreen />
    </AppProviders>
  );
  await act(async () => undefined);
}

function publishWith(status: string, error: unknown = null) {
  jest
    .mocked(usePublishRecorda)
    .mockReturnValue({ error, publish: mockPublish, retry: mockRetry, status } as never);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPublish.mockResolvedValue(undefined);
  publishWith("idle");
  jest.mocked(useFollowing).mockReturnValue({
    data: { pages: [[ANA, BRUNO]] },
    hasNextPage: false,
    isError: false,
    isFetching: false,
    isPending: false,
    isPlaceholderData: false
  } as unknown as ReturnType<typeof useFollowing>);
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

it("lists what the Recorda carries, as a numbered tracklist", async () => {
  await renderScreen();

  expect(screen.getByRole("button", { name: "Mídia: Foto. Trocar" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Música: Take me to the beach · Imagine Dragons" })
  ).toBeTruthy();
  expect(screen.getByLabelText("Sua lembrança")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Marcar amigos: Ninguém marcado" })).toBeTruthy();
});

it("goes back to the camera to change the media", async () => {
  await renderScreen();

  fireEvent.press(screen.getByTestId("new-recorda-media-row"));

  expect(mockGoBack).toHaveBeenCalled();
});

it("tags friends in a sheet that shows them readably, and publishes their ids", async () => {
  await renderScreen();

  fireEvent.press(screen.getByTestId("new-recorda-mentions-row"));
  const sheet = within(screen.getByTestId("friend-mention-sheet"));
  fireEvent.press(sheet.getByRole("checkbox", { name: "Ana Souza, @ana" }));
  fireEvent.press(sheet.getByRole("checkbox", { name: "Bruno Kato, @bruno" }));
  expect(sheet.getByRole("button", { name: "Remover @ana" })).toBeTruthy();
  fireEvent.press(sheet.getByRole("button", { name: "Marcar 2 amigos" }));

  expect(screen.queryByTestId("friend-mention-sheet")).toBeNull();
  expect(screen.getByText("@ana, @bruno")).toBeTruthy();

  fireEvent.press(screen.getByTestId("new-recorda-publish"));
  await waitFor(() =>
    expect(mockPublish).toHaveBeenCalledWith(
      expect.objectContaining({ mentionedUserIds: ["friend-ana", "friend-bruno"] })
    )
  );
});

it("discards changes made in the sheet when it is closed without confirming", async () => {
  await renderScreen();

  fireEvent.press(screen.getByTestId("new-recorda-mentions-row"));
  fireEvent.press(screen.getByRole("checkbox", { name: "Ana Souza, @ana" }));
  fireEvent.press(
    within(screen.getByTestId("friend-mention-sheet")).getByRole("button", { name: "Voltar" })
  );

  expect(screen.getByText("Ninguém marcado")).toBeTruthy();
});

it("publishes without tags when no one is tagged", async () => {
  await renderScreen();

  fireEvent.press(screen.getByTestId("new-recorda-publish"));

  await waitFor(() => expect(mockPublish).toHaveBeenCalled());
  expect(mockPublish.mock.calls[0][0].mentionedUserIds).toBeUndefined();
});

it("saves the photo to the gallery", async () => {
  jest.mocked(saveCardToGallery).mockResolvedValue("saved");
  await renderScreen();

  fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

  await waitFor(() =>
    expect(saveCardToGallery).toHaveBeenCalledWith(mockRecordaDraft.media?.uri, "photo")
  );
  expect(await screen.findByText("Salvo na galeria")).toBeTruthy();
});

it("saves a video as a video", async () => {
  jest.mocked(saveCardToGallery).mockResolvedValue("saved");
  await renderScreen({ ...mockRecordaDraft, media: { type: "video", uri: "file://clip.mp4" } });

  fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

  await waitFor(() => expect(saveCardToGallery).toHaveBeenCalledWith("file://clip.mp4", "video"));
});

it("points to the settings when gallery access is denied", async () => {
  jest.mocked(saveCardToGallery).mockResolvedValue("permission-denied");
  await renderScreen();

  fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      "Permissão necessária",
      expect.any(String),
      expect.arrayContaining([expect.objectContaining({ text: "Abrir Ajustes" })])
    )
  );
});

it("closes the flow on the Feed tab root after publishing", async () => {
  publishWith("success");
  await renderScreen();

  expect(mockNavigate).toHaveBeenCalledWith(
    "Main",
    { screen: "FeedTab", params: { screen: "Feed", pop: true } },
    { pop: true }
  );
});

it("keeps everything on screen and retries when publishing fails", async () => {
  publishWith("error", { step: "upload" });
  await renderScreen();

  expect(screen.getByText("Não foi possível enviar a mídia. Tente novamente.")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));

  await waitFor(() => expect(mockRetry).toHaveBeenCalled());
});

describe("today's theme", () => {
  const TODAY = { day: "2026-12-02", theme_id: "theme-1", title: "Música de viagem" };

  afterEach(() => jest.restoreAllMocks());

  it("comes checked and goes out with the Recorda", async () => {
    jest.spyOn(dailyThemeService, "getToday").mockResolvedValue(TODAY);
    await renderScreen();

    const chip = await screen.findByTestId("new-recorda-theme-chip");
    expect(chip).toBeChecked();
    fireEvent.press(screen.getByTestId("new-recorda-publish"));

    await waitFor(() =>
      expect(mockPublish).toHaveBeenCalledWith(expect.objectContaining({ themeId: "theme-1" }))
    );
  });

  it("can be unchecked, and the Recorda then goes out without it", async () => {
    jest.spyOn(dailyThemeService, "getToday").mockResolvedValue(TODAY);
    await renderScreen();

    fireEvent.press(await screen.findByTestId("new-recorda-theme-chip"));
    expect(screen.getByTestId("new-recorda-theme-chip")).not.toBeChecked();
    fireEvent.press(screen.getByTestId("new-recorda-publish"));

    await waitFor(() => expect(mockPublish).toHaveBeenCalled());
    expect(mockPublish.mock.calls[0][0]).not.toHaveProperty("themeId");
  });

  it("is a plain label while publishing", async () => {
    jest.spyOn(dailyThemeService, "getToday").mockResolvedValue(TODAY);
    publishWith("uploading");
    await renderScreen();

    await screen.findByText("· Música de viagem");
    expect(screen.queryByRole("checkbox", { name: "Tema do dia: Música de viagem" })).toBeNull();
  });

  it("is left out when there is no theme today (404)", async () => {
    jest
      .spyOn(dailyThemeService, "getToday")
      .mockRejectedValue(new ApiError("NOT_FOUND", "Not found", 404, null));
    await renderScreen();
    await act(async () => undefined);

    expect(screen.queryByTestId("new-recorda-theme-chip")).toBeNull();
  });
});

describe("photo filters", () => {
  it("offers the filters under a photo, previewed on it, starting from the original", async () => {
    await renderScreen();

    const carousel = within(screen.getByTestId("photo-filter-carousel"));
    expect(carousel.getAllByRole("button")).toHaveLength(8);
    expect(carousel.getByRole("button", { name: "Original" })).toBeSelected();
    expect(screen.queryByTestId("new-recorda-filtered-photo")).toBeNull();

    // Each filter is rendered once, screen-sized, for its thumbnail and the main preview.
    await waitFor(() => expect(mockApplyColorMatrix).toHaveBeenCalledTimes(7));
    const photoUri = mockRecordaDraft.media?.uri;
    for (const [uri, matrix, maxSize] of mockApplyColorMatrix.mock.calls) {
      expect([uri, matrix.length, maxSize]).toEqual([photoUri, 20, 1280]);
    }
    expect(screen.getByTestId("photo-filter-thumb-original").props.source).toEqual({
      uri: photoUri
    });
    expect(screen.getByTestId("photo-filter-thumb-sepia").props.source.uri).toMatch(
      /recorda-filter-\d+\.jpg$/
    );

    fireEvent.press(carousel.getByRole("button", { name: "Sépia" }));

    expect(carousel.getByRole("button", { name: "Sépia" })).toBeSelected();
    expect(screen.getByTestId("new-recorda-filtered-photo").props.source).toEqual(
      screen.getByTestId("photo-filter-thumb-sepia").props.source
    );
  });

  it("shows the original in place of a preview that failed, and retries it when chosen", async () => {
    for (let i = 0; i < 7; i++) mockApplyColorMatrix.mockRejectedValueOnce(new Error("decode"));
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    await renderScreen();

    await waitFor(() => expect(warn).toHaveBeenCalledTimes(7));
    const original = { uri: mockRecordaDraft.media?.uri };
    expect(screen.getByTestId("photo-filter-thumb-noir").props.source).toEqual(original);

    fireEvent.press(screen.getByRole("button", { name: "Noir" }));

    expect(screen.getByRole("button", { name: "Noir" })).toBeSelected();
    expect(await screen.findByTestId("new-recorda-filtered-photo")).toBeTruthy();
    expect(mockApplyColorMatrix).toHaveBeenCalledTimes(8);
    expect(screen.getByTestId("photo-filter-thumb-noir").props.source.uri).toMatch(
      /recorda-filter-\d+\.jpg$/
    );
    warn.mockRestore();
  });

  it("publishes the photo drawn through the chosen filter, and the original otherwise", async () => {
    await renderScreen();

    fireEvent.press(screen.getByRole("button", { name: "P&B" }));
    fireEvent.press(screen.getByTestId("new-recorda-publish"));

    await waitFor(() => expect(mockPublish).toHaveBeenCalled());
    const uploaded = mockPublish.mock.calls[0][0].media;
    expect(uploaded.uri).toMatch(/^file:\/\/\/cache\/recorda-filter-\d+\.jpg$/);
    expect(uploaded.type).toBe("PHOTO");
    // Drawn at the photo's full size (0) and the posts' JPEG quality.
    const calls = mockApplyColorMatrix.mock.calls;
    const fullSize = calls.flatMap((call, index) => (call[2] === 0 ? [index] : []));
    expect(fullSize).toHaveLength(1);
    expect(calls[fullSize[0]]).toEqual([mockRecordaDraft.media?.uri, expect.any(Array), 0, 0.95]);
    expect(await mockApplyColorMatrix.mock.results[fullSize[0]].value).toBe(uploaded.uri);

    fireEvent.press(screen.getByRole("button", { name: "Original" }));
    fireEvent.press(screen.getByTestId("new-recorda-publish"));
    await waitFor(() => expect(mockPublish).toHaveBeenCalledTimes(2));
    expect(mockPublish.mock.calls[1][0].media.uri).toBe(mockRecordaDraft.media?.uri);
  });

  it("saves the filtered photo to the gallery", async () => {
    jest.mocked(saveCardToGallery).mockResolvedValue("saved");
    await renderScreen();

    fireEvent.press(screen.getByRole("button", { name: "Vívido" }));
    fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(saveCardToGallery).toHaveBeenCalledWith(
        expect.stringMatching(/recorda-filter-\d+\.jpg$/),
        "photo"
      )
    );
  });

  it("says so, and publishes nothing, when the filter can't be applied", async () => {
    await renderScreen();
    await waitFor(() => expect(mockApplyColorMatrix).toHaveBeenCalledTimes(7));
    mockApplyColorMatrix.mockRejectedValueOnce(new Error("decode failed"));

    fireEvent.press(screen.getByRole("button", { name: "Frio" }));
    fireEvent.press(screen.getByTestId("new-recorda-publish"));

    expect(
      await screen.findByText(
        "Não foi possível aplicar o filtro. Tente de novo ou use a foto original."
      )
    ).toBeTruthy();
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it("has no filters for a video", async () => {
    await renderScreen({ ...mockRecordaDraft, media: { type: "video", uri: "file://clip.mp4" } });

    expect(screen.queryByTestId("photo-filter-carousel")).toBeNull();
  });
});
