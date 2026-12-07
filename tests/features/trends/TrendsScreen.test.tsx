import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";

import { musicService } from "@/features/music/services/musicService";
import { trendService } from "@/features/trends/api/trendService";
import { TrendsScreen } from "@/features/trends/screens/TrendsScreen";

import {
  apiError,
  buildCurrentTrend,
  buildResponse,
  notFound,
  renderWithProviders
} from "./trendFixtures";

const mockNavigate = jest.fn();

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: mockNavigate })
}));

const friend = buildResponse({
  author: { profile_picture_url: null, user_id: "u-friend", username: "lara" },
  response_id: "f-1"
});
const stranger = buildResponse({
  author: { profile_picture_url: null, user_id: "u-3", username: "joao" },
  response_id: "a-1"
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(trendService, "getHistory").mockResolvedValue({ items: [] });
});
afterEach(() => jest.restoreAllMocks());

describe("TrendsScreen", () => {
  it("shows the trend of the week with a fan of posts and what people are making", async () => {
    jest
      .spyOn(trendService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend({ following_responses: [friend] }));
    jest
      .spyOn(trendService, "getTrendResponses")
      .mockResolvedValue({ items: [friend, stranger], next_cursor: null });
    renderWithProviders(<TrendsScreen />);

    expect(await screen.findByText("Seu gosto. Mil jeitos de contar.")).toBeTruthy();
    const card = await screen.findByTestId("trends-weekly-card");
    expect(within(card).getByText("Trend da semana")).toBeTruthy();
    // The next trend's countdown sits next to the kicker.
    expect(within(card).getByTestId("trends-countdown")).toBeTruthy();
    expect(within(card).getByRole("header", { name: "3 álbuns que contam" })).toBeTruthy();
    expect(within(card).getByText("Os discos que contam sua história")).toBeTruthy();

    expect(await screen.findByTestId("trends-strip-a-1")).toBeTruthy();
    expect(screen.getByText("@joao")).toBeTruthy();
    expect(screen.getByText("Olha o que estão criando")).toBeTruthy();

    fireEvent.press(screen.getByTestId("trends-strip-a-1"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendResponse", { responseId: "a-1" });

    fireEvent.press(screen.getByTestId("trends-following"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendPage", { trendId: "trend-1" });
  });

  it("fills the empty weekly card with album covers until someone posts", async () => {
    const tracks = Array.from({ length: 8 }, (_, n) => ({
      cover_url: `https://cdn.example.com/${n}.jpg`
    })) as unknown as Awaited<ReturnType<typeof musicService.getPopularTracks>>;
    jest.spyOn(musicService, "getPopularTracks").mockResolvedValue(tracks);
    jest.spyOn(trendService, "getCurrentTrend").mockResolvedValue(buildCurrentTrend());
    jest
      .spyOn(trendService, "getTrendResponses")
      .mockResolvedValue({ items: [], next_cursor: null });
    renderWithProviders(<TrendsScreen />);

    const sample = await screen.findByTestId("trends-weekly-sample");
    // One distinct cover in each of the trend's three places.
    await waitFor(() => {
      const sources = within(sample)
        .UNSAFE_queryAllByProps({ contentFit: "cover" })
        .map((node) => node.props.source as unknown)
        .filter((source): source is string => typeof source === "string");
      expect(new Set(sources).size).toBe(3);
    });
    // Every card names the app at the bottom.
    expect(screen.getByTestId("trend-template-invite")).toBeTruthy();
  });

  it("opens the editor to make yours, or your post once you made it", async () => {
    const current = jest
      .spyOn(trendService, "getCurrentTrend")
      .mockResolvedValue(buildCurrentTrend());
    jest
      .spyOn(trendService, "getTrendResponses")
      .mockResolvedValue({ items: [], next_cursor: null });
    const { unmount } = renderWithProviders(<TrendsScreen />);

    fireEvent.press(await screen.findByText("Fazer minha versão"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendBuild", { trendId: "trend-1" });
    expect(await screen.findByTestId("trends-no-responses")).toBeTruthy();
    unmount();

    current.mockResolvedValue(buildCurrentTrend({ my_response_id: "mine-1" }));
    renderWithProviders(<TrendsScreen />);
    fireEvent.press(await screen.findByText("Ver minha versão"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendResponse", { responseId: "mine-1" });
  });

  it("says trends are coming back when they are switched off", async () => {
    jest.spyOn(trendService, "getCurrentTrend").mockRejectedValue(notFound());
    const responses = jest.spyOn(trendService, "getTrendResponses");
    renderWithProviders(<TrendsScreen />);

    expect(await screen.findByTestId("trends-off")).toBeTruthy();
    expect(screen.getByText("As trends voltam em breve")).toBeTruthy();
    expect(responses).not.toHaveBeenCalled();
  });

  it("offers a retry when the trend can't load", async () => {
    const get = jest.spyOn(trendService, "getCurrentTrend").mockRejectedValue(apiError(500));
    renderWithProviders(<TrendsScreen />);

    fireEvent.press(await screen.findByTestId("trends-retry", {}, { timeout: 4000 }));
    expect(get.mock.calls.length).toBeGreaterThan(1);
  });
});
