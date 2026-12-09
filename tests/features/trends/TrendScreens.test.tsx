import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { captureRef } from "react-native-view-shot";

import { shareCardGeneric } from "@/features/share/services/cardExport";

import { ProfileTrendsTab } from "@/features/trends/components/ProfileTrendsTab";
import { trendService } from "@/features/trends/api/trendService";
import { TrendPageScreen } from "@/features/trends/screens/TrendPageScreen";
import { TrendResponseScreen } from "@/features/trends/screens/TrendResponseScreen";
import { TrendZoomScreen } from "@/features/trends/screens/TrendZoomScreen";
import { WeeklyTrendScreen } from "@/features/trends/screens/WeeklyTrendScreen";

import {
  apiError,
  buildCurrentTrend,
  buildResponse,
  buildTrend,
  ME,
  notFound,
  renderWithProviders
} from "./trendFixtures";

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock("react-native-view-shot", () => ({ captureRef: jest.fn() }));
jest.mock("@/features/share/services/cardExport", () => ({
  saveCardToGallery: jest.fn(),
  shareCardGeneric: jest.fn()
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate, replace: mockReplace }),
  useRoute: () => ({ name: "Trend", params: mockParams })
}));

const layout = (width: number, height: number) => ({
  nativeEvent: { layout: { height, width, x: 0, y: 0 } }
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});
afterEach(() => jest.restoreAllMocks());

describe("TrendPageScreen", () => {
  beforeEach(() => {
    mockParams = { trendId: "trend-1" };
  });

  it("shows the trend without a kicker, the people you follow first, then everyone", async () => {
    const friend = buildResponse({ response_id: "f-1" });
    jest
      .spyOn(trendService, "getTrend")
      .mockResolvedValue(buildTrend({ following_responses: [friend], responses_count: 12 }));
    const responses = jest.spyOn(trendService, "getTrendResponses").mockResolvedValue({
      items: [
        friend,
        buildResponse({
          author: { profile_picture_url: null, user_id: "u3", username: "joao" },
          response_id: "a-1"
        })
      ],
      next_cursor: null
    });
    renderWithProviders(<TrendPageScreen />);

    expect(await screen.findByRole("header", { name: "3 álbuns que contam" })).toBeTruthy();
    expect(screen.getByText("Os discos que contam sua história")).toBeTruthy();
    expect(screen.getByText(/12 pessoas fizeram/)).toBeTruthy();
    expect(screen.getByText(/3 álbuns$/)).toBeTruthy();
    expect(screen.queryByText("Trend da semana")).toBeNull();
    expect(screen.getByText("Respostas de quem você segue")).toBeTruthy();
    expect(await screen.findByTestId("trend-grid-a-1")).toBeTruthy();
    // The friend's post is not repeated under everyone's.
    expect(screen.getAllByTestId("trend-grid-f-1")).toHaveLength(1);
    expect(responses).toHaveBeenCalledWith("trend-1", "all", null, expect.anything());

    fireEvent.press(screen.getByTestId("trend-grid-a-1"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendResponse", { responseId: "a-1" });

    fireEvent.press(screen.getByTestId("trend-page-cta"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendBuild", { trendId: "trend-1" });
  });

  it("opens your post when you made one, and says when nobody did", async () => {
    jest
      .spyOn(trendService, "getTrend")
      .mockResolvedValue(buildTrend({ my_response_id: "mine", responses_count: 1 }));
    jest
      .spyOn(trendService, "getTrendResponses")
      .mockResolvedValue({ items: [], next_cursor: null });
    renderWithProviders(<TrendPageScreen />);

    expect(
      await screen.findByText("Ninguém respondeu ainda. Seja a primeira pessoa.")
    ).toBeTruthy();
    expect(screen.getByText(/1 pessoa fez/)).toBeTruthy();
    fireEvent.press(screen.getByText("Ver a minha"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendResponse", { responseId: "mine" });
  });

  it("loads more posts near the end of the page", async () => {
    jest.spyOn(trendService, "getTrend").mockResolvedValue(buildTrend());
    const responses = jest
      .spyOn(trendService, "getTrendResponses")
      .mockResolvedValueOnce({ items: [buildResponse({ response_id: "p1" })], next_cursor: "c2" })
      .mockResolvedValueOnce({ items: [buildResponse({ response_id: "p2" })], next_cursor: null });
    renderWithProviders(<TrendPageScreen />);
    await screen.findByTestId("trend-grid-p1");

    fireEvent.scroll(screen.getByTestId("trend-page-scroll"), {
      nativeEvent: {
        contentOffset: { x: 0, y: 900 },
        contentSize: { height: 1200, width: 390 },
        layoutMeasurement: { height: 700, width: 390 }
      }
    });

    expect(await screen.findByTestId("trend-grid-p2")).toBeTruthy();
    expect(responses).toHaveBeenLastCalledWith("trend-1", "all", "c2", expect.anything());
  });

  it("retries the posts when they fail to load", async () => {
    jest.spyOn(trendService, "getTrend").mockResolvedValue(buildTrend());
    const responses = jest
      .spyOn(trendService, "getTrendResponses")
      .mockRejectedValueOnce(apiError(500))
      .mockResolvedValueOnce({ items: [buildResponse({ response_id: "p1" })], next_cursor: null });
    renderWithProviders(<TrendPageScreen />);

    fireEvent.press(await screen.findByText("Tentar novamente"));

    expect(await screen.findByTestId("trend-grid-p1")).toBeTruthy();
    expect(responses).toHaveBeenCalledTimes(2);
  });

  it("shows an error with a retry when the trend can't load", async () => {
    jest.spyOn(trendService, "getTrend").mockRejectedValueOnce(notFound());
    jest.spyOn(trendService, "getTrendResponses").mockRejectedValue(apiError(500));
    renderWithProviders(<TrendPageScreen />);

    expect(await screen.findByText("Esta trend não está disponível.")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Voltar"));
    expect(mockGoBack).toHaveBeenCalled();
  });
});

describe("TrendResponseScreen", () => {
  beforeEach(() => {
    mockParams = { responseId: "resp-1" };
  });

  async function renderPost(response = buildResponse()) {
    jest.spyOn(trendService, "getResponse").mockResolvedValue(response);
    const result = renderWithProviders(<TrendResponseScreen />);
    fireEvent(screen.getByTestId("trend-response-body"), "layout", layout(390, 720));
    await screen.findByTestId(`trend-post-${response.response_id}`);
    return result;
  }

  it("shows someone else's post with join, trend link, zoom and author actions", async () => {
    await renderPost();

    expect(screen.getByText("@maria")).toBeTruthy();
    expect(screen.getByText("· 3 álbuns que contam")).toBeTruthy();
    expect(screen.queryByTestId("trend-post-delete")).toBeNull();

    fireEvent.press(screen.getByTestId("trend-post-join"));
    expect(mockNavigate).toHaveBeenLastCalledWith("TrendBuild", {
      layout: "LIST",
      theme: "COVER",
      trendId: "trend-1",
      viaResponseId: "resp-1",
      viaUsername: "maria"
    });

    fireEvent.press(screen.getByTestId("trend-post-open-trend"));
    expect(mockNavigate).toHaveBeenLastCalledWith("TrendPage", { trendId: "trend-1" });

    fireEvent.press(screen.getByTestId("trend-post-template"));
    expect(mockNavigate).toHaveBeenLastCalledWith("TrendZoom", { responseId: "resp-1" });

    fireEvent.press(screen.getByLabelText("Abrir perfil de maria"));
    expect(mockNavigate).toHaveBeenLastCalledWith("Main", {
      params: { params: { userId: "user-2" }, screen: "UserProfile" },
      screen: "FeedTab"
    });
  });

  it("likes the post through the trend endpoint", async () => {
    const setLike = jest
      .spyOn(trendService, "setLike")
      .mockResolvedValue({ is_liked: true, likes_count: 6 });
    await renderPost();

    await act(async () => {
      fireEvent.press(screen.getByTestId("trend-like-resp-1"));
    });

    await waitFor(() => expect(setLike).toHaveBeenCalledWith("resp-1", true));
    expect(screen.getByTestId("trend-like-resp-1")).toBeSelected();
  });

  it("opens the trend post's comments and sends one", async () => {
    const getComments = jest.spyOn(trendService, "getComments").mockResolvedValue([
      {
        avatar_url: null,
        comment_id: "c1",
        content: "que lista",
        created_at: "2026-12-01T12:00:00Z",
        user_id: "u9",
        username: "ana"
      }
    ]);
    const createComment = jest.spyOn(trendService, "createComment").mockResolvedValue({
      avatar_url: null,
      comment_id: "c2",
      content: "concordo",
      created_at: "2026-12-01T13:00:00Z",
      user_id: ME,
      username: "me"
    });
    await renderPost();

    fireEvent.press(screen.getByTestId("trend-comment-resp-1"));
    expect(await screen.findByText("que lista")).toBeTruthy();
    expect(getComments).toHaveBeenCalledWith("resp-1", expect.anything());

    fireEvent.changeText(screen.getByTestId("comments-sheet-input"), "concordo");
    fireEvent.press(screen.getByTestId("comments-sheet-send"));
    expect(await screen.findByText("concordo")).toBeTruthy();
    expect(createComment).toHaveBeenCalledWith("resp-1", "concordo");

    // A commenter's name opens their profile and closes the sheet.
    fireEvent.press(screen.getByLabelText("Abrir perfil de ana"));
    expect(mockNavigate).toHaveBeenLastCalledWith("Main", {
      params: { params: { userId: "u9" }, screen: "UserProfile" },
      screen: "FeedTab"
    });
    await waitFor(() => expect(screen.queryByTestId("comments-sheet")).toBeNull());

    fireEvent.press(screen.getByTestId("trend-comment-resp-1"));
    fireEvent.press(await screen.findByTestId("comments-sheet-close"));
    await waitFor(() => expect(screen.queryByTestId("comments-sheet")).toBeNull());
  });

  it("shares your own post as an image, like before posting", async () => {
    jest.mocked(captureRef).mockResolvedValue("file:///post.png");
    jest.mocked(shareCardGeneric).mockResolvedValue(undefined);
    await renderPost(
      buildResponse({ author: { profile_picture_url: null, user_id: ME, username: "me" } })
    );

    fireEvent.press(screen.getByTestId("trend-share-resp-1"));
    await waitFor(() => expect(shareCardGeneric).toHaveBeenCalledWith("file:///post.png"));
    expect(captureRef).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ height: 1920, width: 1080 })
    );
    await waitFor(() =>
      expect(
        screen.queryByTestId("trend-post-export-card", { includeHiddenElements: true })
      ).toBeNull()
    );
  });

  it("offers no share on someone else's post", async () => {
    await renderPost();
    expect(screen.queryByTestId("trend-share-resp-1")).toBeNull();
  });

  it("deletes your own post (no join link on it) and leaves the screen", async () => {
    const remove = jest.spyOn(trendService, "deleteResponse").mockResolvedValue(undefined);
    await renderPost(
      buildResponse({ author: { profile_picture_url: null, user_id: ME, username: "me" } })
    );

    expect(screen.queryByTestId("trend-post-join")).toBeNull();
    fireEvent.press(screen.getByTestId("trend-post-delete"));
    expect(await screen.findByText("Excluir seu post da trend?")).toBeTruthy();
    fireEvent.press(screen.getByTestId("delete-recorda-confirm"));

    await waitFor(() => expect(remove).toHaveBeenCalledWith("resp-1"));
    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
  });

  it("keeps the dialog with an error when deleting fails, and cancels", async () => {
    jest.spyOn(trendService, "deleteResponse").mockRejectedValue(apiError(500));
    await renderPost(
      buildResponse({ author: { profile_picture_url: null, user_id: ME, username: "me" } })
    );

    fireEvent.press(screen.getByTestId("trend-post-delete"));
    fireEvent.press(await screen.findByTestId("delete-recorda-confirm"));
    expect(
      await screen.findByText("Não foi possível excluir o post. Tente novamente.")
    ).toBeTruthy();
    expect(mockGoBack).not.toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText("Cancelar"));
    await waitFor(() => expect(screen.queryByText("Excluir seu post da trend?")).toBeNull());
  });

  it("opens your own profile from your post", async () => {
    await renderPost(
      buildResponse({ author: { profile_picture_url: null, user_id: ME, username: "me" } })
    );
    fireEvent.press(screen.getByLabelText("Abrir perfil de me"));
    expect(mockNavigate).toHaveBeenLastCalledWith("Main", {
      params: { screen: "Profile" },
      screen: "ProfileTab"
    });
  });

  it("says a deleted post is gone, without a retry", async () => {
    jest.spyOn(trendService, "getResponse").mockRejectedValue(notFound());
    renderWithProviders(<TrendResponseScreen />);

    expect(await screen.findByText("Este post não está mais disponível.")).toBeTruthy();
    expect(screen.queryByText("Tentar novamente")).toBeNull();
  });
});

describe("TrendZoomScreen", () => {
  it("shows the card large and closes on a tap", async () => {
    mockParams = { responseId: "resp-1" };
    jest.spyOn(trendService, "getResponse").mockResolvedValue(buildResponse());
    renderWithProviders(<TrendZoomScreen />);

    expect(screen.getByText("Carregando trend...")).toBeTruthy();
    expect(await screen.findByTestId("trend-template")).toBeTruthy();
    expect(screen.getByText("Album 1")).toBeTruthy();

    fireEvent.press(screen.getByTestId("trend-zoom-close"));
    fireEvent.press(screen.getByTestId("trend-zoom-screen"));
    expect(mockGoBack).toHaveBeenCalledTimes(2);
  });
});

describe("WeeklyTrendScreen", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  });

  it("reveals the trend of the week on the record and starts yours", async () => {
    jest.spyOn(trendService, "getCurrentTrend").mockResolvedValue(buildCurrentTrend());
    renderWithProviders(<WeeklyTrendScreen />);

    expect(await screen.findByTestId("weekly-trend-title", {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.getByText("A trend da semana é…")).toBeTruthy();
    expect(screen.getByLabelText("3 álbuns que contam")).toBeTruthy();

    fireEvent.press(screen.getByTestId("weekly-trend-start"));
    expect(mockReplace).toHaveBeenCalledWith("TrendBuild", { trendId: "trend-1" });
    fireEvent.press(screen.getByTestId("weekly-trend-later"));
    fireEvent.press(screen.getByTestId("weekly-trend-close"));
    expect(mockGoBack).toHaveBeenCalledTimes(2);
  });

  it("does not open the editor on its own", async () => {
    jest.spyOn(trendService, "getCurrentTrend").mockResolvedValue(buildCurrentTrend());
    renderWithProviders(<WeeklyTrendScreen />);

    await screen.findByTestId("weekly-trend-title", {}, { timeout: 3000 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 1200)));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("offers your post when you already made it", async () => {
    jest
      .spyOn(trendService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend({ my_response_id: "mine" }));
    renderWithProviders(<WeeklyTrendScreen />);

    fireEvent.press(await screen.findByText("Ver a minha", {}, { timeout: 3000 }));
    expect(mockReplace).toHaveBeenCalledWith("TrendResponse", { responseId: "mine" });
  });

  it("hides the trend when trends are off on the server", async () => {
    jest.spyOn(trendService, "getCurrentTrend").mockRejectedValue(notFound());
    renderWithProviders(<WeeklyTrendScreen />);

    expect(await screen.findByText("Esta trend não está disponível.")).toBeTruthy();
    expect(screen.queryByTestId("weekly-trend-start")).toBeNull();
  });
});

describe("ProfileTrendsTab", () => {
  it("lists your trend posts with the trend's name and loads more", async () => {
    const getUser = jest
      .spyOn(trendService, "getUserResponses")
      .mockResolvedValueOnce({ items: [buildResponse({ response_id: "p1" })], next_cursor: "c2" })
      .mockResolvedValueOnce({ items: [buildResponse({ response_id: "p2" })], next_cursor: null });
    renderWithProviders(<ProfileTrendsTab isOwn userId={ME} />);

    expect(screen.getByTestId("profile-trends-loading")).toBeTruthy();
    fireEvent(await screen.findByTestId("profile-trends-grid"), "layout", layout(360, 600));
    const cell = await screen.findByTestId("trend-grid-p1");
    // The trend's name is printed on the card and repeated under it.
    expect(within(cell).getAllByText("3 álbuns que contam")).toHaveLength(2);

    fireEvent.press(cell);
    expect(mockNavigate).toHaveBeenCalledWith("TrendResponse", { responseId: "p1" });

    fireEvent.press(screen.getByText("Ver mais"));
    expect(await screen.findByTestId("trend-grid-p2")).toBeTruthy();
    expect(getUser).toHaveBeenLastCalledWith(ME, "c2", expect.anything());
    expect(screen.queryByText("Ver mais")).toBeNull();
  });

  it("has an empty state for you and for others", async () => {
    jest
      .spyOn(trendService, "getUserResponses")
      .mockResolvedValue({ items: [], next_cursor: null });
    const { unmount } = renderWithProviders(<ProfileTrendsTab isOwn userId={ME} />);
    expect(await screen.findByText("Suas trends aparecem aqui")).toBeTruthy();
    expect(screen.getByText("Cada trend que você responder fica guardada nesta aba.")).toBeTruthy();
    unmount();

    renderWithProviders(<ProfileTrendsTab isOwn={false} userId="u2" />);
    expect(await screen.findByText("Nenhuma trend por aqui ainda")).toBeTruthy();
  });

  it("shows an error with a retry", async () => {
    const getUser = jest
      .spyOn(trendService, "getUserResponses")
      .mockRejectedValueOnce(apiError(500))
      .mockResolvedValueOnce({ items: [], next_cursor: null });
    renderWithProviders(<ProfileTrendsTab isOwn={false} userId="u2" />);

    expect(await screen.findByText("Não foi possível carregar as trends.")).toBeTruthy();
    fireEvent.press(screen.getByText("Tentar novamente"));
    expect(await screen.findByText("Nenhuma trend por aqui ainda")).toBeTruthy();
    expect(getUser).toHaveBeenCalledTimes(2);
  });
});
