import { getStartedService } from "@/features/get-started/api/getStartedService";
import { publishPendingFirstTrend } from "@/features/get-started/hooks/publishPendingFirstTrend";
import { firstTrendDraft } from "@/features/get-started/state/firstTrendDraft";
import {
  normalizeUsernameInput,
  suggestUsername,
  usernameProblem
} from "@/features/get-started/utils/username";
import { musicService } from "@/features/music/services/musicService";
import { trendService } from "@/features/trends/api/trendService";
import { apiClient } from "@/services/api";
import { secureStorage } from "@/services/storage";

import { apiError, buildCurrentTrend, buildResponse, notFound } from "../trends/trendFixtures";
import { DRAFT } from "./getStartedFixtures";

jest.mock("@/services/storage", () => ({
  secureStorage: { getItem: jest.fn(), removeItem: jest.fn(), setItem: jest.fn() }
}));

afterEach(() => {
  jest.restoreAllMocks();
  firstTrendDraft.clear();
});

describe("username helpers", () => {
  it("keeps what can be an @: no leading @, lower case, no spaces", () => {
    expect(normalizeUsernameInput("@@Maria Clara")).toBe("mariaclara");
  });

  it("asks for 3 characters and only letters, numbers, dot and _", () => {
    expect(usernameProblem("ab")).toBe("short");
    expect(usernameProblem("ana-souza")).toBe("invalid");
    expect(usernameProblem("ana.souza_1")).toBeNull();
  });

  it("suggests an @ from the name, without accents", () => {
    expect(suggestUsername("  Maria Clára  Souza! ")).toBe("maria.clara.souza");
    expect(suggestUsername("Jô")).toBe("");
  });
});

describe("getStartedService", () => {
  it("reads the trend of the week without an account, null when trends are off", async () => {
    const get = jest.spyOn(apiClient, "get").mockResolvedValueOnce(buildCurrentTrend());
    await expect(getStartedService.getCurrentTrend()).resolves.toMatchObject({
      trend_id: "trend-1"
    });
    expect(get).toHaveBeenCalledWith("/trends/current", { signal: undefined });

    get.mockRejectedValueOnce(notFound());
    await expect(getStartedService.getCurrentTrend()).resolves.toBeNull();

    get.mockRejectedValueOnce(apiError(500));
    await expect(getStartedService.getCurrentTrend()).rejects.toMatchObject({ status: 500 });
  });

  it("checks an @, leaving the decision to sign-up on servers without the route", async () => {
    const get = jest
      .spyOn(apiClient, "get")
      .mockResolvedValueOnce({ available: true, username: "ana.b" });
    await expect(getStartedService.checkUsername("ana.b")).resolves.toEqual({
      available: true,
      username: "ana.b"
    });
    expect(get).toHaveBeenCalledWith("/auth/username-available?username=ana.b", {
      signal: undefined
    });

    get.mockRejectedValueOnce(notFound());
    await expect(getStartedService.checkUsername("ana.b")).resolves.toBeNull();

    get.mockRejectedValueOnce(apiError(500));
    await expect(getStartedService.checkUsername("ana.b")).rejects.toMatchObject({ status: 500 });
  });

  it("takes each popular cover once for the welcome wall", async () => {
    const track = { album: "", artist: "", genre_id: null, preview_url: null, title: "" };
    jest.spyOn(musicService, "getPopularTracks").mockResolvedValue([
      { ...track, cover_url: "a.jpg", id: 1 },
      { ...track, cover_url: "a.jpg", id: 2 },
      { ...track, cover_url: null, id: 3 },
      { ...track, cover_url: "b.jpg", id: 4 }
    ]);
    await expect(getStartedService.getWelcomeCovers()).resolves.toEqual(["a.jpg", "b.jpg"]);
  });
});

describe("publishPendingFirstTrend", () => {
  it("does nothing without a card", async () => {
    const create = jest.spyOn(trendService, "createResponse");
    await expect(publishPendingFirstTrend("u1")).resolves.toBe("none");
    expect(create).not.toHaveBeenCalled();
  });

  it("posts the card once and marks the week's trend as seen", async () => {
    firstTrendDraft.set(DRAFT);
    const create = jest.spyOn(trendService, "createResponse").mockResolvedValue(buildResponse());

    await expect(publishPendingFirstTrend("u1")).resolves.toBe("posted");
    expect(create).toHaveBeenCalledWith("trend-1", DRAFT.payload);
    expect(secureStorage.setItem).toHaveBeenCalledWith("weekly_trend_seen_u1", "trend-1");
    expect(firstTrendDraft.get()).toBeNull();
    await expect(publishPendingFirstTrend("u1")).resolves.toBe("none");
  });

  it("treats an answer already posted as done, and drops the card on other failures", async () => {
    firstTrendDraft.set(DRAFT);
    const create = jest.spyOn(trendService, "createResponse").mockRejectedValueOnce(apiError(409));
    await expect(publishPendingFirstTrend("u1")).resolves.toBe("already-posted");

    firstTrendDraft.set(DRAFT);
    create.mockRejectedValueOnce(apiError(502));
    await expect(publishPendingFirstTrend("u1")).resolves.toBe("failed");
    expect(firstTrendDraft.get()).toBeNull();
  });

  it("still posts when the seen marker can't be stored", async () => {
    firstTrendDraft.set(DRAFT);
    jest.spyOn(trendService, "createResponse").mockResolvedValue(buildResponse());
    jest.mocked(secureStorage.setItem).mockRejectedValueOnce(new Error("locked"));
    await expect(publishPendingFirstTrend("u1")).resolves.toBe("posted");
  });
});
