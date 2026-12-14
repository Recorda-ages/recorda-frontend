import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

import { registerForPushNotifications } from "@/features/push/pushService";
import { usePushNotifications } from "@/features/push/usePushNotifications";
import { authApiClient } from "@/services/api";
import { secureStorage } from "@/services/storage";

import { setMockIsDevice } from "../../mocks/expoDevice";
import { createClient } from "../trends/trendFixtures";

const mocked = jest.mocked(Notifications);

let post: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  setMockIsDevice(true);
  mocked.getPermissionsAsync.mockResolvedValue({ canAskAgain: true, granted: true } as never);
  mocked.requestPermissionsAsync.mockResolvedValue({ canAskAgain: true, granted: true } as never);
  mocked.getLastNotificationResponse.mockReturnValue(null);
  post = jest.spyOn(authApiClient, "post").mockResolvedValue(undefined);
  jest.spyOn(secureStorage, "setItem").mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("registerForPushNotifications", () => {
  it("registers the Expo token for this platform and keeps it for sign-out", async () => {
    await registerForPushNotifications();

    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith("/push-devices", {
      platform: "ios",
      token: "ExponentPushToken[test]"
    });
    expect(secureStorage.setItem).toHaveBeenCalledWith("push_token", "ExponentPushToken[test]");
  });

  it("asks for permission once, and stops when it's denied", async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ canAskAgain: true, granted: false } as never);
    mocked.requestPermissionsAsync.mockResolvedValue({
      canAskAgain: false,
      granted: false
    } as never);

    await registerForPushNotifications();

    expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(post).not.toHaveBeenCalled();
  });

  it("registers after permission is granted on asking", async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ canAskAgain: true, granted: false } as never);

    await registerForPushNotifications();

    expect(post).toHaveBeenCalledWith("/push-devices", expect.anything());
  });

  it("doesn't ask again once the system says no", async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ canAskAgain: false, granted: false } as never);

    await registerForPushNotifications();

    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it("skips simulators", async () => {
    setMockIsDevice(false);

    await registerForPushNotifications();

    expect(mocked.getPermissionsAsync).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it("creates the Android channel first and registers as android", async () => {
    jest.replaceProperty(Platform, "OS", "android");

    await registerForPushNotifications();

    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
      "default",
      expect.objectContaining({ name: "Recorda" })
    );
    expect(post).toHaveBeenCalledWith(
      "/push-devices",
      expect.objectContaining({ platform: "android" })
    );
  });
});

describe("usePushNotifications", () => {
  function wrapper(userId: string | null = "me-1") {
    const client = createClient(userId);
    return function Wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
  }

  const weeklyTap = {
    notification: { request: { content: { data: { trend_id: "t1", type: "WEEKLY_TREND" } } } }
  };

  it("registers once the signed-in Feed shows, once per account", async () => {
    const open = jest.fn();
    const { rerender } = renderHook(
      ({ route }: { route: string }) => usePushNotifications(route, open),
      { initialProps: { route: "Splash" }, wrapper: wrapper() }
    );
    expect(post).not.toHaveBeenCalled();

    rerender({ route: "Feed" });
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    rerender({ route: "Profile" });
    rerender({ route: "Feed" });
    await act(async () => undefined);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("swallows a failed registration", async () => {
    post.mockRejectedValue(new Error("offline"));
    renderHook(() => usePushNotifications("Feed", jest.fn()), { wrapper: wrapper() });
    await waitFor(() => expect(post).toHaveBeenCalled());
  });

  it("keeps a push tapped with the app closed until the Feed is up", async () => {
    mocked.getLastNotificationResponse.mockReturnValue(weeklyTap as never);
    const open = jest.fn();
    const { rerender } = renderHook(
      ({ route }: { route: string }) => usePushNotifications(route, open),
      { initialProps: { route: "Splash" }, wrapper: wrapper() }
    );
    expect(open).not.toHaveBeenCalled();

    rerender({ route: "Feed" });

    expect(open).toHaveBeenCalledWith({ trend_id: "t1", type: "WEEKLY_TREND" });
    expect(mocked.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it("opens a push tapped while the app is on the Feed, ignoring unknown ones", () => {
    const open = jest.fn();
    renderHook(() => usePushNotifications("Feed", open), { wrapper: wrapper() });
    const listener = mocked.addNotificationResponseReceivedListener.mock.calls[0][0];

    act(() => listener({ notification: { request: { content: { data: {} } } } } as never));
    expect(open).not.toHaveBeenCalled();

    act(() =>
      listener({
        notification: {
          request: { content: { data: { day: "2026-12-02", theme_id: "th", type: "DAILY_THEME" } } }
        }
      } as never)
    );
    expect(open).toHaveBeenCalledWith({ day: "2026-12-02", theme_id: "th", type: "DAILY_THEME" });
  });

  it("does nothing signed out", () => {
    mocked.getLastNotificationResponse.mockReturnValue(weeklyTap as never);
    const open = jest.fn();
    renderHook(() => usePushNotifications("Feed", open), { wrapper: wrapper(null) });

    expect(open).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
});
