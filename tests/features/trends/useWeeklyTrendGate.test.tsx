import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { trendService } from "@/features/trends/api/trendService";
import { useWeeklyTrendGate } from "@/features/trends/hooks/useWeeklyTrendGate";
import { secureStorage } from "@/services/storage";

import { buildCurrentTrend, createClient, ME, notFound } from "./trendFixtures";

function wrapper() {
  const client = createClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

let getItem: jest.SpyInstance;
let setItem: jest.SpyInstance;
let getCurrent: jest.SpyInstance;

beforeEach(() => {
  getItem = jest.spyOn(secureStorage, "getItem").mockResolvedValue(null);
  setItem = jest.spyOn(secureStorage, "setItem").mockResolvedValue(undefined);
  getCurrent = jest.spyOn(trendService, "getCurrentTrend").mockResolvedValue(buildCurrentTrend());
});
afterEach(() => jest.restoreAllMocks());

describe("useWeeklyTrendGate", () => {
  it("opens a new trend once, on the Feed, and remembers it for this user", async () => {
    const open = jest.fn();
    const { rerender } = renderHook(
      ({ route }: { route: string }) => useWeeklyTrendGate(route, open),
      { initialProps: { route: "Splash" }, wrapper: wrapper() }
    );
    expect(getCurrent).not.toHaveBeenCalled();

    rerender({ route: "Feed" });

    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(getItem).toHaveBeenCalledWith(`weekly_trend_seen_${ME}`);
    expect(setItem).toHaveBeenCalledWith(`weekly_trend_seen_${ME}`, "trend-1");

    rerender({ route: "Profile" });
    rerender({ route: "Feed" });
    await act(async () => undefined);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("doesn't open a trend already seen", async () => {
    getItem.mockResolvedValue("trend-1");
    const open = jest.fn();
    renderHook(() => useWeeklyTrendGate("Feed", open), { wrapper: wrapper() });

    await waitFor(() => expect(getItem).toHaveBeenCalled());
    await act(async () => undefined);
    expect(open).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it("does nothing when trends are off (404) or storage fails", async () => {
    getCurrent.mockRejectedValueOnce(notFound());
    const open = jest.fn();
    renderHook(() => useWeeklyTrendGate("Feed", open), { wrapper: wrapper() });
    await waitFor(() => expect(getCurrent).toHaveBeenCalled());
    await act(async () => undefined);
    expect(getItem).not.toHaveBeenCalled();

    getItem.mockRejectedValue(new Error("keychain"));
    renderHook(() => useWeeklyTrendGate("Feed", open), { wrapper: wrapper() });
    await waitFor(() => expect(getItem).toHaveBeenCalled());
    await act(async () => undefined);
    expect(open).not.toHaveBeenCalled();
  });
});
