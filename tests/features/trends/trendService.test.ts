import { dailyThemeService } from "@/features/daily-theme";
import { trendService } from "@/features/trends/api/trendService";
import { trendQueryKeys } from "@/features/trends/queryKeys";
import { apiClient, authApiClient } from "@/services/api";

describe("trendService", () => {
  let get: jest.SpyInstance;
  let post: jest.SpyInstance;
  let remove: jest.SpyInstance;

  beforeEach(() => {
    get = jest.spyOn(authApiClient, "get").mockResolvedValue({});
    post = jest.spyOn(authApiClient, "post").mockResolvedValue({});
    remove = jest.spyOn(authApiClient, "delete").mockResolvedValue(undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it("reads the timeline, leaving an empty cursor out", async () => {
    await trendService.getTimeline("following", null);
    await trendService.getTimeline("general", "a b");
    expect(get).toHaveBeenNthCalledWith(1, "/feed/timeline?scope=following", {
      signal: undefined
    });
    expect(get).toHaveBeenNthCalledWith(2, "/feed/timeline?cursor=a%20b&scope=general", {
      signal: undefined
    });
  });

  it("reads trends and their posts, escaping ids", async () => {
    await trendService.getCurrentTrend();
    await trendService.getHistory();
    await trendService.getTrend("t/1");
    await trendService.getTrendResponses("t1", "all", "c1");
    await trendService.getResponse("r1");
    await trendService.getUserResponses("u1", null);
    await trendService.getComments("r1");
    const publicGet = jest.spyOn(apiClient, "get").mockResolvedValue([]);
    await trendService.searchAlbums("  daft punk ");
    await trendService.searchAlbums("daft punk", undefined, 50);

    // Album search is public: visitors build their first card with it.
    expect(publicGet).toHaveBeenCalledWith("/music/albums/search?q=daft%20punk", {
      signal: undefined
    });
    expect(publicGet).toHaveBeenCalledWith("/music/albums/search?offset=50&q=daft%20punk", {
      signal: undefined
    });
    expect(get.mock.calls.map(([path]) => path)).toEqual([
      "/trends/current",
      "/trends/history",
      "/trends/t%2F1",
      "/trends/t1/responses?cursor=c1&scope=all",
      "/trend-responses/r1",
      "/users/u1/trend-responses",
      "/trend-responses/r1/comments"
    ]);
  });

  it("posts, likes, comments and deletes", async () => {
    const payload = {
      items: [{ deezer_id: "1", item_type: "ALBUM" as const }],
      layout: "HERO" as const,
      theme: "DARK" as const
    };
    await trendService.createResponse("t1", payload);
    await trendService.setLike("r1", true);
    await trendService.setLike("r1", false);
    await trendService.createComment("r1", "boa");
    await trendService.deleteComment("r1", "c1");
    await trendService.deleteResponse("r1");

    expect(post).toHaveBeenNthCalledWith(1, "/trends/t1/responses", payload);
    expect(post).toHaveBeenNthCalledWith(2, "/trend-responses/r1/like");
    expect(post).toHaveBeenNthCalledWith(3, "/trend-responses/r1/comments", { content: "boa" });
    expect(remove.mock.calls.map(([path]) => path)).toEqual([
      "/trend-responses/r1/like",
      "/trend-responses/r1/comments/c1",
      "/trend-responses/r1"
    ]);
  });

  it("reads the daily themes", async () => {
    await dailyThemeService.getToday();
    await dailyThemeService.getUpcoming(7);
    expect(get.mock.calls.map(([path]) => path)).toEqual([
      "/themes/today",
      "/themes/upcoming?days=7"
    ]);
  });
});

describe("trendQueryKeys", () => {
  it("nests every key under trends", () => {
    expect(trendQueryKeys.current()).toEqual(["trends", "current"]);
    expect(trendQueryKeys.detail("t1")).toEqual(["trends", "detail", "t1"]);
    expect(trendQueryKeys.responses("t1", "all")).toEqual(["trends", "responses", "t1", "all"]);
    expect(trendQueryKeys.response("r1")).toEqual(["trends", "response", "r1"]);
    expect(trendQueryKeys.comments("r1")).toEqual(["trends", "comments", "r1"]);
    expect(trendQueryKeys.user("u1")).toEqual(["trends", "user", "u1"]);
  });
});
