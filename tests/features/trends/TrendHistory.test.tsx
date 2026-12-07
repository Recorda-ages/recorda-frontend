import { fireEvent, screen, within } from "@testing-library/react-native";

import { trendService } from "@/features/trends/api/trendService";
import { TrendHistoryScreen } from "@/features/trends/screens/TrendHistoryScreen";
import { TrendsScreen } from "@/features/trends/screens/TrendsScreen";

import {
  buildCurrentTrend,
  buildHistoryItem,
  notFound,
  renderWithProviders
} from "./trendFixtures";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate })
}));

const current = buildHistoryItem({
  is_current: true,
  last_week_start: "2026-11-30",
  title: "3 álbuns que contam",
  trend_id: "trend-1"
});
const past = (n: number, overrides = {}) =>
  buildHistoryItem({
    preview_images: [],
    responses_count: n,
    title: `Trend antiga ${n}`,
    trend_id: `old-${n}`,
    ...overrides
  });

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe("TrendHistoryScreen", () => {
  it("lists every trend, the one of the week first, and makes any of them", async () => {
    jest.spyOn(trendService, "getHistory").mockResolvedValue({
      items: [current, past(1, { my_response_id: "mine-1" }), past(2)]
    });
    renderWithProviders(<TrendHistoryScreen />);

    expect(await screen.findByText("Todas as trends")).toBeTruthy();
    const week = screen.getByTestId("trend-history-trend-1");
    expect(within(week).getByText("Da semana")).toBeTruthy();
    const old = screen.getByTestId("trend-history-old-2");
    expect(within(old).getByText(/^Semana de /)).toBeTruthy();
    expect(within(old).getByText(/2 pessoas fizeram/)).toBeTruthy();
    // Made already: the button says so.
    expect(within(screen.getByTestId("trend-history-old-1")).getByText("Ver a minha")).toBeTruthy();

    fireEvent.press(screen.getByTestId("trend-history-action-old-2"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendBuild", { trendId: "old-2" });
    fireEvent.press(screen.getByTestId("trend-history-action-old-1"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendResponse", { responseId: "mine-1" });
    fireEvent.press(old);
    expect(mockNavigate).toHaveBeenCalledWith("TrendPage", { trendId: "old-2" });

    fireEvent.press(screen.getByLabelText("Voltar"));
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("retries when the list fails to load", async () => {
    const getHistory = jest
      .spyOn(trendService, "getHistory")
      .mockRejectedValueOnce(notFound())
      .mockResolvedValue({ items: [] });
    renderWithProviders(<TrendHistoryScreen />);

    fireEvent.press(await screen.findByTestId("trend-history-retry"));
    expect(await screen.findByTestId("trend-history-empty")).toBeTruthy();
    expect(getHistory).toHaveBeenCalledTimes(2);
  });
});

describe("TrendsScreen past trends", () => {
  beforeEach(() => {
    jest.spyOn(trendService, "getCurrentTrend").mockResolvedValue(buildCurrentTrend());
    jest
      .spyOn(trendService, "getTrendResponses")
      .mockResolvedValue({ items: [], next_cursor: null });
  });

  it("shows the latest past trends under the week's, and opens the full list", async () => {
    jest.spyOn(trendService, "getHistory").mockResolvedValue({
      items: [current, ...[1, 2, 3, 4, 5].map((n) => past(n))]
    });
    renderWithProviders(<TrendsScreen />);

    const list = await screen.findByTestId("trends-past-list");
    expect(screen.getByText("Trends anteriores")).toBeTruthy();
    // The week's trend is already on top: only past ones, four at most.
    expect(within(list).queryByTestId("trend-history-trend-1")).toBeNull();
    expect(within(list).getByTestId("trend-history-old-4")).toBeTruthy();
    expect(within(list).queryByTestId("trend-history-old-5")).toBeNull();

    fireEvent.press(within(list).getByTestId("trend-history-action-old-1"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendBuild", { trendId: "old-1" });

    fireEvent.press(screen.getByText("Ver as 5 trends anteriores"));
    expect(mockNavigate).toHaveBeenCalledWith("TrendHistory");
    fireEvent.press(screen.getByTestId("trends-past-header"));
    expect(mockNavigate).toHaveBeenCalledTimes(3);
  });

  it("leaves the section out when there are no past trends or the list fails", async () => {
    jest.spyOn(trendService, "getHistory").mockRejectedValue(notFound());
    renderWithProviders(<TrendsScreen />);

    expect(await screen.findByTestId("trends-no-responses")).toBeTruthy();
    expect(screen.queryByTestId("trends-past-list")).toBeNull();
  });
});
