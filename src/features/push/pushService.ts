import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

import { authApiClient } from "@/services/api";
import { secureStorage } from "@/services/storage";

const PUSH_TOKEN_KEY = "push_token";
const ANDROID_CHANNEL_ID = "default";

/** What the server puts in a push's data, to open the right screen when it's tapped. */
export type PushData =
  | { day: string; theme_id: string; type: "DAILY_THEME" }
  | { trend_id: string; type: "WEEKLY_TREND" }
  /** Likes, comments, mentions, followers, trends and moderation: opens the list. */
  | { notification_id: string; notification_type: string; type: "NOTIFICATION" };

// Pushes that arrive with the app open show as a banner too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

/**
 * Asks for permission (once; the system remembers the answer) and registers this device's
 * Expo push token with the server, for the daily theme, weekly trend and notification pushes. Silently
 * does nothing on simulators, when permission is denied or when the server lacks the route.
 */
export async function registerForPushNotifications() {
  if (!Device.isDevice || (Platform.OS !== "ios" && Platform.OS !== "android")) return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      importance: AndroidImportance.DEFAULT,
      name: "Recorda"
    });
  }

  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) {
    granted = (await Notifications.requestPermissionsAsync()).granted;
  }
  if (!granted) return;

  // The project id comes from app.json (extra.eas.projectId).
  const { data: token } = await Notifications.getExpoPushTokenAsync();
  await authApiClient.post<void>("/push-devices", { platform: Platform.OS, token });
  await secureStorage.setItem(PUSH_TOKEN_KEY, token);
}

/**
 * Unregisters this device on sign-out, so the next account on it doesn't get the previous
 * one's pushes. Must run while the session token is still stored. Never throws.
 */
export async function unregisterPushDevice() {
  try {
    const token = await secureStorage.getItem(PUSH_TOKEN_KEY);
    if (!token) return;
    await secureStorage.removeItem(PUSH_TOKEN_KEY);
    await authApiClient.delete<void>(`/push-devices?token=${encodeURIComponent(token)}`);
  } catch {
    // Signing out must not depend on this; the server drops dead tokens on its own.
  }
}

export function parsePushData(data: unknown): PushData | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (record.type === "WEEKLY_TREND" && typeof record.trend_id === "string") {
    return { trend_id: record.trend_id, type: "WEEKLY_TREND" };
  }
  if (record.type === "NOTIFICATION") {
    return {
      notification_id: String(record.notification_id ?? ""),
      notification_type: String(record.notification_type ?? ""),
      type: "NOTIFICATION"
    };
  }
  if (record.type === "DAILY_THEME") {
    return {
      day: String(record.day ?? ""),
      theme_id: String(record.theme_id ?? ""),
      type: "DAILY_THEME"
    };
  }
  return null;
}
