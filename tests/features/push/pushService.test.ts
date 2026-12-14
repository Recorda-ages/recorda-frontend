import { parsePushData, unregisterPushDevice } from "@/features/push/pushService";
import { authApiClient } from "@/services/api";
import { secureStorage } from "@/services/storage";

describe("parsePushData", () => {
  it("reads a notification push", () => {
    expect(
      parsePushData({ notification_id: "n1", notification_type: "LIKE", type: "NOTIFICATION" })
    ).toEqual({ notification_id: "n1", notification_type: "LIKE", type: "NOTIFICATION" });
  });

  it("reads the weekly trend and daily theme pushes", () => {
    expect(parsePushData({ trend_id: "t1", type: "WEEKLY_TREND" })).toEqual({
      trend_id: "t1",
      type: "WEEKLY_TREND"
    });
    expect(parsePushData({ day: "2026-12-02", theme_id: "th", type: "DAILY_THEME" })).toEqual({
      day: "2026-12-02",
      theme_id: "th",
      type: "DAILY_THEME"
    });
  });

  it("ignores anything else", () => {
    expect(parsePushData(undefined)).toBeNull();
    expect(parsePushData({ type: "WEEKLY_TREND" })).toBeNull();
    expect(parsePushData({ type: "OTHER" })).toBeNull();
  });
});

describe("unregisterPushDevice", () => {
  afterEach(() => jest.restoreAllMocks());

  it("deletes the stored token, URL-encoded", async () => {
    jest.spyOn(secureStorage, "getItem").mockResolvedValue("ExponentPushToken[a b]");
    jest.spyOn(secureStorage, "removeItem").mockResolvedValue(undefined);
    const remove = jest.spyOn(authApiClient, "delete").mockResolvedValue(undefined);

    await unregisterPushDevice();

    expect(remove).toHaveBeenCalledWith("/push-devices?token=ExponentPushToken%5Ba%20b%5D");
  });

  it("does nothing without a token and never throws", async () => {
    jest.spyOn(secureStorage, "getItem").mockResolvedValue(null);
    const remove = jest.spyOn(authApiClient, "delete");

    await expect(unregisterPushDevice()).resolves.toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
  });
});
