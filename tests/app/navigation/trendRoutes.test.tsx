import { act, render } from "@testing-library/react-native";
import type { NavigationContainerRefWithCurrent } from "@react-navigation/native";

import { RootNavigator } from "@/app/navigation/RootNavigator";
import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppProviders } from "@/app/providers/AppProviders";
import type { PushData } from "@/features/push";
import { trendService } from "@/features/trends/api/trendService";

let mockNavigationRef: NavigationContainerRefWithCurrent<RootStackParamList>;
let mockOpenPush: ((data: PushData) => void) | undefined;
let mockOpenWeekly: (() => void) | undefined;
const mockRoutes: (string | undefined)[] = [];

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useNavigationContainerRef: () => {
      mockNavigationRef = actual.useNavigationContainerRef();
      return mockNavigationRef;
    }
  };
});
jest.mock("@/features/splash", () => ({ SplashScreen: () => null }));
jest.mock("@/features/push", () => ({
  usePushNotifications: (route: string | undefined, open: (data: PushData) => void) => {
    mockRoutes.push(route);
    mockOpenPush = open;
  }
}));
jest.mock("@/features/trends", () => ({
  ...jest.requireActual("@/features/trends"),
  useWeeklyTrendGate: (_route: string | undefined, open: () => void) => {
    mockOpenWeekly = open;
  }
}));
jest.mock("@/services/storage", () => ({
  secureStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    removeItem: jest.fn().mockResolvedValue(undefined),
    setItem: jest.fn()
  }
}));

beforeEach(() => {
  // The trend screens stay loading; only the routing is under test.
  jest.spyOn(trendService, "getTrend").mockReturnValue(new Promise(() => undefined));
  jest.spyOn(trendService, "getTrendResponses").mockReturnValue(new Promise(() => undefined));
  jest.spyOn(trendService, "getCurrentTrend").mockReturnValue(new Promise(() => undefined));
});
afterEach(() => jest.restoreAllMocks());

function renderApp() {
  render(
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}

it("tells the push and weekly hooks which screen is showing", async () => {
  renderApp();
  await act(async () => undefined);
  expect(mockRoutes).toContain("Splash");
});

it("opens the trend page from a weekly trend push", async () => {
  renderApp();
  await act(async () => undefined);

  await act(async () => mockOpenPush?.({ trend_id: "trend-7", type: "WEEKLY_TREND" }));

  const route = mockNavigationRef.getCurrentRoute();
  expect(route?.name).toBe("TrendPage");
  expect(route?.params).toEqual({ trendId: "trend-7" });
});

it("opens the camera from a daily theme push", async () => {
  renderApp();
  await act(async () => undefined);

  await act(async () => mockOpenPush?.({ day: "2026-12-02", theme_id: "t", type: "DAILY_THEME" }));

  expect(mockNavigationRef.getCurrentRoute()?.name).toBe("Camera");
});

it("opens the notifications list from a notification push", async () => {
  renderApp();
  await act(async () => undefined);

  await act(async () =>
    mockOpenPush?.({ notification_id: "n1", notification_type: "LIKE", type: "NOTIFICATION" })
  );

  expect(mockNavigationRef.getCurrentRoute()?.name).toBe("Notifications");
});

it("opens the weekly reveal when the gate asks", async () => {
  renderApp();
  await act(async () => undefined);

  await act(async () => mockOpenWeekly?.());

  expect(mockNavigationRef.getCurrentRoute()?.name).toBe("WeeklyTrend");
});
