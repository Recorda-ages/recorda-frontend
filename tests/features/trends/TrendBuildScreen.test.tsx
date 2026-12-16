import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { BackHandler, FlatList } from "react-native";
import { captureRef } from "react-native-view-shot";

import { getStartedService } from "@/features/get-started/api/getStartedService";
import { firstTrendDraft } from "@/features/get-started/state/firstTrendDraft";
import {
  saveCardToGallery,
  shareCardGeneric,
  shareCardToInstagramStories
} from "@/features/share/services/cardExport";

import { musicService } from "@/features/music/services/musicService";
import { trendService } from "@/features/trends/api/trendService";
import { TrendBuildScreen } from "@/features/trends/screens/TrendBuildScreen";
import type { TrendBuildParams } from "@/app/navigation/types";

import {
  apiError,
  buildCurrentTrend,
  buildResponse,
  buildTrend,
  notFound,
  renderWithProviders
} from "./trendFixtures";

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockReplace = jest.fn();
const mockSetOptions = jest.fn();
let mockParams: TrendBuildParams = { trendId: "trend-1" };

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({
    goBack: mockGoBack,
    navigate: mockNavigate,
    replace: mockReplace,
    setOptions: mockSetOptions
  }),
  useRoute: () => ({ name: "TrendBuild", params: mockParams })
}));

jest.mock("react-native-view-shot", () => ({ captureRef: jest.fn() }));
jest.mock("@/features/share/services/cardExport", () => ({
  shareCardToInstagramStories: jest.fn(),
  saveCardToGallery: jest.fn(),
  shareCardGeneric: jest.fn()
}));

const ALBUMS = [
  { artist: "Daft Punk", cover_url: "https://cdn.example.com/a1.jpg", id: 1, title: "Discovery" },
  { artist: "Air", cover_url: null, id: 2, title: "Moon Safari" },
  { artist: "Justice", cover_url: "https://cdn.example.com/a3.jpg", id: 3, title: "Cross" },
  { artist: "Phoenix", cover_url: "https://cdn.example.com/a4.jpg", id: 4, title: "Wolfgang" }
];

let getTrend: jest.SpyInstance;
let searchAlbums: jest.SpyInstance;
let createResponse: jest.SpyInstance;
let getPopularAlbums: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { trendId: "trend-1" };
  getTrend = jest.spyOn(trendService, "getTrend").mockResolvedValue(buildTrend());
  searchAlbums = jest.spyOn(trendService, "searchAlbums").mockResolvedValue(ALBUMS);
  getPopularAlbums = jest.spyOn(trendService, "getPopularAlbums").mockResolvedValue([]);
  createResponse = jest
    .spyOn(trendService, "createResponse")
    .mockResolvedValue(buildResponse({ response_id: "new-1" }));
});
afterEach(() => jest.restoreAllMocks());

async function search(text: string) {
  fireEvent.changeText(await screen.findByTestId("trend-build-search"), text);
  return screen.findByTestId("trend-result-1", {}, { timeout: 2000 });
}

async function pickThree() {
  await search("disco");
  for (const id of ["1", "2", "3"]) fireEvent.press(screen.getByTestId(`trend-result-${id}`));
}

describe("TrendBuildScreen", () => {
  it("picks the items in order, then posts with the chosen theme", async () => {
    renderWithProviders(<TrendBuildScreen />);

    expect(await screen.findByText("3 álbuns que contam")).toBeTruthy();
    expect(screen.getByText("0 de 3 escolhidos")).toBeTruthy();
    expect(screen.getByTestId("trend-build-next")).toBeDisabled();

    await pickThree();
    expect(searchAlbums).toHaveBeenCalledWith("disco", expect.anything(), 0);
    expect(screen.getByText("3 de 3 escolhidos")).toBeTruthy();
    // Full: the remaining result can't be added.
    expect(screen.getByTestId("trend-result-4")).toBeDisabled();

    fireEvent.press(screen.getByTestId("trend-build-next"));
    expect(await screen.findByTestId("trend-build-style")).toBeTruthy();
    // Three items allow only the list, so there is no layout picker.
    expect(screen.queryByTestId("trend-layout-GRID")).toBeNull();

    fireEvent.press(screen.getByTestId("trend-theme-PAPER"));
    // The exported image, and only it, invites whoever sees it to make theirs.
    const exportCard = screen.getByTestId("trend-build-export-card");
    expect(within(exportCard).getByTestId("trend-template-invite")).toBeTruthy();
    expect(within(exportCard).getByText(/Baixe o.*e faça o seu/)).toBeTruthy();
    // The preview and the exported card both name the app at the bottom.
    expect(screen.getAllByTestId("trend-template-invite")).toHaveLength(2);
    fireEvent.press(screen.getByTestId("trend-build-post"));

    await waitFor(() =>
      expect(createResponse).toHaveBeenCalledWith("trend-1", {
        items: [
          { deezer_id: "1", item_type: "ALBUM" },
          { deezer_id: "2", item_type: "ALBUM" },
          { deezer_id: "3", item_type: "ALBUM" }
        ],
        layout: "LIST",
        show_names: true,
        theme: "PAPER"
      })
    );
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("TrendResponse", { responseId: "new-1" })
    );
    expect(await screen.findByText("Seu post da trend foi publicado.")).toBeTruthy();
  });

  it("unpicks from a result or from its slot", async () => {
    renderWithProviders(<TrendBuildScreen />);
    await search("disco");

    fireEvent.press(screen.getByTestId("trend-result-1"));
    fireEvent.press(screen.getByTestId("trend-result-2"));
    expect(screen.getByText("2 de 3 escolhidos")).toBeTruthy();

    fireEvent.press(screen.getByTestId("trend-result-1"));
    expect(screen.getByText("1 de 3 escolhidos")).toBeTruthy();

    // The second pick sits in the second slot; tapping it empties the slot.
    fireEvent.press(screen.getByLabelText("Remover Moon Safari"));
    expect(screen.getByText("0 de 3 escolhidos")).toBeTruthy();
    expect(screen.getByLabelText("Posição 1, vazia")).toBeTruthy();
  });

  it("joining from a post inherits its theme and layout and says whose post it answers", async () => {
    getTrend.mockResolvedValue(buildTrend({ item_count: 4 }));
    mockParams = {
      layout: "GRID",
      theme: "COVER",
      trendId: "trend-1",
      viaResponseId: "resp-9",
      viaUsername: "maria"
    };
    renderWithProviders(<TrendBuildScreen />);

    expect(await screen.findByText("Respondendo à trend que @maria postou")).toBeTruthy();
    await search("disco");
    for (const id of ["1", "2", "3", "4"])
      fireEvent.press(screen.getByTestId(`trend-result-${id}`));
    fireEvent.press(screen.getByTestId("trend-build-next"));

    expect(screen.getByTestId("trend-theme-COVER")).toBeSelected();
    expect(screen.getByTestId("trend-layout-GRID")).toBeSelected();
    expect(
      within(screen.getByTestId("trend-build-style")).getByTestId("trend-build-via")
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId("trend-layout-LIST"));
    fireEvent.press(screen.getByTestId("trend-build-post"));

    await waitFor(() =>
      expect(createResponse).toHaveBeenCalledWith(
        "trend-1",
        expect.objectContaining({ layout: "LIST", theme: "COVER", via_response_id: "resp-9" })
      )
    );
  });

  it.each([
    [422, "Confira suas escolhas e tente de novo."],
    [502, "O catálogo de músicas está fora do ar. Tente de novo em instantes."],
    [500, "Não foi possível postar. Tente novamente."]
  ])("maps a %s on posting to a message and stays on the editor", async (status, message) => {
    createResponse.mockRejectedValue(apiError(status));
    renderWithProviders(<TrendBuildScreen />);
    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));
    fireEvent.press(screen.getByTestId("trend-build-post"));

    expect(await screen.findByText(message)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.getByTestId("trend-build-style")).toBeTruthy();
  });

  it("sends a 409 (already answered) to the trend page", async () => {
    createResponse.mockRejectedValue(apiError(409));
    renderWithProviders(<TrendBuildScreen />);
    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));
    fireEvent.press(screen.getByTestId("trend-build-post"));

    expect(await screen.findByText("Você já fez a sua nesta trend.")).toBeTruthy();
    expect(mockReplace).toHaveBeenCalledWith("TrendPage", { trendId: "trend-1" });
  });

  it("goes back from the style step to the picks, and from the picks out", async () => {
    renderWithProviders(<TrendBuildScreen />);
    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));
    fireEvent.press(screen.getByLabelText("Voltar"));

    expect(await screen.findByTestId("trend-build-pick")).toBeTruthy();
    expect(screen.getByText("3 de 3 escolhidos")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Voltar"));
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("posts the card with pictures only when the names are turned off", async () => {
    renderWithProviders(<TrendBuildScreen />);
    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));
    const exportCard = await screen.findByTestId("trend-build-export-card");
    expect(within(exportCard).getByText("Discovery", { includeHiddenElements: true })).toBeTruthy();

    expect(screen.getByRole("switch", { name: "Nomes no card" })).toBeChecked();
    fireEvent.press(screen.getByTestId("trend-names-toggle"));
    expect(screen.getByRole("switch", { name: "Nomes no card" })).not.toBeChecked();
    expect(within(exportCard).queryByText("Discovery", { includeHiddenElements: true })).toBeNull();
    fireEvent.press(screen.getByTestId("trend-build-post"));

    await waitFor(() =>
      expect(createResponse).toHaveBeenCalledWith(
        "trend-1",
        expect.objectContaining({ show_names: false })
      )
    );
  });

  it("only swipes back from the screen edge, and not at all while choosing the card", async () => {
    renderWithProviders(<TrendBuildScreen />);
    await pickThree();
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });

    fireEvent.press(screen.getByTestId("trend-build-next"));
    // A sideways drag on the theme carousel must never pop the screen and lose the picks.
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });

    fireEvent.press(screen.getByLabelText("Voltar"));
    expect(await screen.findByTestId("trend-build-pick")).toBeTruthy();
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
  });

  it("returns to the picks on Android's back button while choosing the card", async () => {
    const addListener = jest.spyOn(BackHandler, "addEventListener");
    renderWithProviders(<TrendBuildScreen />);
    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));

    const onBack = addListener.mock.calls.at(-1)?.[1] as () => boolean;
    let handled = false;
    act(() => {
      handled = onBack();
    });
    expect(handled).toBe(true);
    expect(await screen.findByTestId("trend-build-pick")).toBeTruthy();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it("suggests what is trending before anything is typed, and hides it while searching", async () => {
    getPopularAlbums.mockResolvedValue([
      { artist: "Hot Artist", cover_url: null, id: 901, title: "Hot Album" },
      { artist: "Other", cover_url: null, id: 902, title: "Second Hot" }
    ]);
    renderWithProviders(<TrendBuildScreen />);

    expect(await screen.findByText("Em alta agora")).toBeTruthy();
    fireEvent.press(await screen.findByTestId("trend-result-901"));
    expect(screen.getByText("1 de 3 escolhidos")).toBeTruthy();

    await search("disco");
    expect(screen.queryByText("Em alta agora")).toBeNull();
    expect(screen.queryByTestId("trend-result-902")).toBeNull();
  });

  it("shows no suggestions when the server has no album chart yet", async () => {
    getPopularAlbums.mockRejectedValue(notFound());
    renderWithProviders(<TrendBuildScreen />);

    expect(await screen.findByTestId("trend-build-search")).toBeTruthy();
    await waitFor(() => expect(getPopularAlbums).toHaveBeenCalled());
    expect(screen.queryByText("Em alta agora")).toBeNull();
  });

  it("offers your post when you already made one", async () => {
    getTrend.mockResolvedValue(buildTrend({ my_response_id: "mine-1" }));
    renderWithProviders(<TrendBuildScreen />);

    fireEvent.press(await screen.findByText("Ver a minha"));
    expect(mockReplace).toHaveBeenCalledWith("TrendResponse", { responseId: "mine-1" });
    expect(screen.queryByTestId("trend-build-search")).toBeNull();
  });

  it("shows an error with a retry when the trend can't load", async () => {
    // A 404 is not retried, so the error shows at once.
    getTrend.mockRejectedValueOnce(notFound());
    renderWithProviders(<TrendBuildScreen />);

    expect(await screen.findByText("Esta trend não está disponível.")).toBeTruthy();
    fireEvent.press(screen.getByText("Tentar novamente"));
    expect(await screen.findByText("3 álbuns que contam")).toBeTruthy();
  });

  it("loads more albums at the end of the list, without repeats, naming singles", async () => {
    const page = Array.from({ length: 50 }, (_, n) => ({
      artist: `Artist ${n + 1}`,
      cover_url: null,
      id: n + 1,
      title: `Album ${n + 1}`
    }));
    searchAlbums.mockImplementation(async (_q: string, _signal: unknown, offset: number) =>
      offset === 0
        ? page
        : [
            page[0], // already on the first page
            { artist: "Artist 2", cover_url: null, id: 902, title: "Album 2" }, // a re-release
            { artist: "Late", cover_url: null, id: 951, record_type: "single", title: "Found" }
          ]
    );
    renderWithProviders(<TrendBuildScreen />);
    await search("disco");

    fireEvent(screen.UNSAFE_getByType(FlatList), "onEndReached");
    await waitFor(() =>
      expect(searchAlbums).toHaveBeenLastCalledWith("disco", expect.anything(), 50)
    );
    // The list only draws the first rows; its data is the whole merged result.
    await waitFor(() => expect(screen.UNSAFE_getByType(FlatList).props.data).toHaveLength(51));
    const data = screen.UNSAFE_getByType(FlatList).props.data as {
      deezerId: string;
      subtitle: string | null;
    }[];
    expect(data.filter((pick) => pick.deezerId === "1")).toHaveLength(1);
    expect(data.some((pick) => pick.deezerId === "902")).toBe(false);
    expect(data.at(-1)).toMatchObject({ deezerId: "951", subtitle: "Late · Single" });
  });

  it("says when nothing is found, or when search fails", async () => {
    searchAlbums.mockResolvedValueOnce([]);
    renderWithProviders(<TrendBuildScreen />);
    fireEvent.changeText(await screen.findByTestId("trend-build-search"), "zzz");
    expect(
      await screen.findByText("Nada encontrado. Tente outro nome.", {}, { timeout: 2000 })
    ).toBeTruthy();

    searchAlbums.mockRejectedValueOnce(new Error("offline"));
    fireEvent.changeText(screen.getByTestId("trend-build-search"), "yyy");
    expect(
      await screen.findByText("Não foi possível buscar agora.", {}, { timeout: 2000 })
    ).toBeTruthy();
  });

  it("lets a mixed trend switch what it searches", async () => {
    getTrend.mockResolvedValue(buildTrend({ item_count: 1, item_type: "MIXED" }));
    const searchArtists = jest
      .spyOn(musicService, "searchArtists")
      .mockResolvedValue([{ id: 7, name: "Björk", picture_url: null } as never]);
    const searchTracks = jest
      .spyOn(musicService, "searchTracks")
      .mockResolvedValue([{ artist: "Björk", cover_url: null, id: 8, title: "Jóga" } as never]);
    renderWithProviders(<TrendBuildScreen />);

    fireEvent.press(await screen.findByTestId("trend-type-ARTIST"));
    fireEvent.changeText(screen.getByTestId("trend-build-search"), "bjork");
    expect(await screen.findByText("Björk", {}, { timeout: 2000 })).toBeTruthy();
    expect(searchArtists).toHaveBeenCalledWith("bjork", expect.anything());

    fireEvent.press(screen.getByTestId("trend-type-TRACK"));
    expect(await screen.findByText("Jóga", {}, { timeout: 2000 })).toBeTruthy();
    expect(searchTracks).toHaveBeenCalledWith("bjork", expect.anything());

    fireEvent.press(screen.getByTestId("trend-result-8"));
    fireEvent.press(screen.getByTestId("trend-build-next"));
    fireEvent.press(screen.getByTestId("trend-build-post"));
    await waitFor(() =>
      expect(createResponse).toHaveBeenCalledWith(
        "trend-1",
        expect.objectContaining({
          items: [{ deezer_id: "8", item_type: "TRACK" }],
          layout: "HERO",
          theme: "DARK"
        })
      )
    );
  });

  it("builds the first trend without an account and asks for one instead of posting", async () => {
    mockParams = { firstTrend: true, trendId: "trend-1" };
    const publicTrend = jest
      .spyOn(getStartedService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend());
    renderWithProviders(<TrendBuildScreen />);

    expect(await screen.findByText("Trend da semana")).toBeTruthy();
    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));
    fireEvent.press(await screen.findByTestId("trend-build-post"));

    expect(mockNavigate).toHaveBeenCalledWith("SignUpIntro");
    expect(createResponse).not.toHaveBeenCalled();
    expect(getTrend).not.toHaveBeenCalled();
    expect(publicTrend).toHaveBeenCalled();
    expect(firstTrendDraft.get()).toMatchObject({
      payload: {
        items: [
          { deezer_id: "1", item_type: "ALBUM" },
          { deezer_id: "2", item_type: "ALBUM" },
          { deezer_id: "3", item_type: "ALBUM" }
        ],
        layout: "LIST",
        theme: "DARK"
      },
      preview: { itemCount: 3, title: "3 álbuns que contam" },
      trendId: "trend-1"
    });
    firstTrendDraft.clear();
  });

  it("sends the card to Instagram Stories from its destination", async () => {
    jest.mocked(captureRef).mockResolvedValue("file:///card.png");
    jest.mocked(shareCardToInstagramStories).mockResolvedValueOnce("shared");
    renderWithProviders(<TrendBuildScreen />);

    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));
    fireEvent.press(await screen.findByTestId("trend-build-stories"));
    await waitFor(() =>
      expect(shareCardToInstagramStories).toHaveBeenCalledWith("file:///card.png")
    );
    expect(screen.getByText("Publicar no Recorda")).toBeTruthy();
  });

  it("shares or saves the card as a full HD image, without an account", async () => {
    jest.mocked(captureRef).mockResolvedValue("file:///card.png");
    jest
      .mocked(saveCardToGallery)
      .mockResolvedValueOnce("saved")
      .mockResolvedValueOnce("permission-denied");
    jest
      .mocked(shareCardGeneric)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("User did cancel"))
      .mockRejectedValueOnce(new Error("boom"));
    renderWithProviders(<TrendBuildScreen />);

    await pickThree();
    fireEvent.press(screen.getByTestId("trend-build-next"));
    fireEvent.press(await screen.findByTestId("trend-build-share"));
    await waitFor(() => expect(shareCardGeneric).toHaveBeenCalledWith("file:///card.png"));
    expect(captureRef).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ height: 1920, width: 1080 })
    );

    fireEvent.press(screen.getByTestId("trend-build-save"));
    expect(await screen.findByText("Card salvo na galeria.")).toBeTruthy();
    fireEvent.press(screen.getByTestId("trend-build-save"));
    expect(await screen.findByText("Permita o acesso às fotos para salvar o card.")).toBeTruthy();

    // Closing the share sheet says nothing; a real failure does.
    fireEvent.press(screen.getByTestId("trend-build-share"));
    await waitFor(() => expect(shareCardGeneric).toHaveBeenCalledTimes(2));
    expect(
      screen.queryByText("Não foi possível exportar agora. Confira a conexão e tente novamente.")
    ).toBeNull();
    fireEvent.press(screen.getByTestId("trend-build-share"));
    expect(
      await screen.findByText(
        "Não foi possível exportar agora. Confira a conexão e tente novamente."
      )
    ).toBeTruthy();
  });
});
