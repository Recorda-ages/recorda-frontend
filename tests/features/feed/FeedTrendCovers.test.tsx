import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";

import { FeedTrendCovers } from "@/features/feed/components/FeedTrendCovers";
import { trendService } from "@/features/trends/api/trendService";
import { i18n } from "@/i18n";

import { buildCurrentTrend, buildItem, buildResponse } from "../trends/trendFixtures";

let mockReduceMotion = false;
jest.mock("@/hooks/useReduceMotion", () => ({ useReduceMotion: () => mockReduceMotion }));

function renderCovers(trend = buildCurrentTrend(), onPress = jest.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <FeedTrendCovers onPress={onPress} trend={trend} />
      </QueryClientProvider>
    </I18nextProvider>
  );
  return onPress;
}

describe("FeedTrendCovers", () => {
  beforeEach(() => {
    mockReduceMotion = false;
  });
  afterEach(() => jest.restoreAllMocks());

  it("names the trend for screen readers and opens it on tap", () => {
    jest.spyOn(trendService, "getPopularAlbums").mockResolvedValue([]);
    const onPress = renderCovers();

    fireEvent.press(screen.getByRole("button", { name: "Trend da semana: 3 álbuns que contam" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("feed-trend-covers-ping")).toBeTruthy();
  });

  it("uses friends' covers and skips the chart when there are enough", () => {
    const getPopularAlbums = jest.spyOn(trendService, "getPopularAlbums").mockResolvedValue([]);
    const friend = buildResponse({ items: [buildItem(1), buildItem(2), buildItem(3)] });
    renderCovers(buildCurrentTrend({ following_responses: [friend] }));

    expect(getPopularAlbums).not.toHaveBeenCalled();
  });

  it("falls back to what is trending when no friend made it yet", async () => {
    const getPopularAlbums = jest
      .spyOn(trendService, "getPopularAlbums")
      .mockResolvedValue([
        { artist: "A", cover_url: "https://cdn.example.com/hot.jpg", id: 1, title: "Hot" }
      ]);
    renderCovers();

    await waitFor(() => expect(getPopularAlbums).toHaveBeenCalled());
  });

  it("keeps still when the system asks for reduced motion", () => {
    mockReduceMotion = true;
    jest.spyOn(trendService, "getPopularAlbums").mockResolvedValue([]);
    renderCovers();

    expect(screen.queryByTestId("feed-trend-covers-ping")).toBeNull();
  });
});
