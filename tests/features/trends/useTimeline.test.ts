import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { feedService } from "@/features/feed/services/feedService";
import type { FeedItem } from "@/features/feed/types";
import { trendService } from "@/features/trends/api/trendService";
import { useTimeline } from "@/features/trends/hooks/useTrendQueries";
import { ApiError } from "@/services/api";

jest.mock("@/features/feed/services/feedService", () => ({
  feedService: { getFollowingFeed: jest.fn(), getGeneralFeed: jest.fn() }
}));
jest.mock("@/features/trends/api/trendService", () => ({
  trendService: { getTimeline: jest.fn() }
}));

const mockGetTimeline = trendService.getTimeline as jest.Mock;
const mockGetGeneralFeed = feedService.getGeneralFeed as jest.Mock;

const RECORDA = { recorda_id: "r1" } as FeedItem;

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client }, children);
  };
}

beforeEach(() => jest.clearAllMocks());

describe("useTimeline", () => {
  it("reads the timeline, with Recordas and trend posts", async () => {
    const page = {
      items: [{ kind: "RECORDA", recorda: RECORDA }],
      next_cursor: null
    };
    mockGetTimeline.mockResolvedValueOnce(page);

    const { result } = renderHook(() => useTimeline("general", true), {
      wrapper: createWrapper()
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages[0]).toEqual(page);
    expect(mockGetTimeline).toHaveBeenCalledWith("general", null, expect.anything());
    expect(mockGetGeneralFeed).not.toHaveBeenCalled();
  });

  it("falls back to the old feed, paging with its cursor, on a server without the timeline", async () => {
    mockGetTimeline.mockRejectedValue(new ApiError("NOT_FOUND", "Not found", 404, null));
    mockGetGeneralFeed
      .mockResolvedValueOnce({ items: [RECORDA], next_cursor: "c2" })
      .mockResolvedValueOnce({ items: [], next_cursor: null });

    const { result } = renderHook(() => useTimeline("general", true), {
      wrapper: createWrapper()
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages[0].items).toEqual([{ kind: "RECORDA", recorda: RECORDA }]);

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockGetGeneralFeed).toHaveBeenLastCalledWith("c2", expect.anything());
    expect(mockGetTimeline).toHaveBeenCalledTimes(1);
  });

  it("surfaces other errors instead of falling back", async () => {
    mockGetTimeline.mockRejectedValueOnce(new ApiError("SERVER", "Boom", 500, null));

    const { result } = renderHook(() => useTimeline("general", true), {
      wrapper: createWrapper()
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockGetGeneralFeed).not.toHaveBeenCalled();
  });
});
