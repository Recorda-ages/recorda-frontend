import * as Sharing from "expo-sharing";
import { Linking, Platform } from "react-native";
import type { Social } from "react-native-share";

import { i18n } from "@/i18n";

const INSTAGRAM_ANDROID_PACKAGE = "com.instagram.android";
const INSTAGRAM_STORIES_SCHEME = "instagram-stories://share";

function downloadCard(uri: string) {
  if (typeof document === "undefined") {
    throw new Error("Card downloads are unavailable outside a browser.");
  }

  const anchor = document.createElement("a");
  anchor.href = uri;
  anchor.download = "recorda-card.png";
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export async function shareCardGeneric(uri: string): Promise<void> {
  if (Platform.OS === "web") {
    downloadCard(uri);
    return;
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("System sharing is unavailable on this device.");
  }

  await Sharing.shareAsync(uri, {
    mimeType: "image/png",
    UTI: "public.png",
    dialogTitle: i18n.t("shareCard.shareDialogTitle")
  });
}

export async function shareCardToInstagramStories(uri: string): Promise<"shared" | "fallback"> {
  if (Platform.OS === "web") {
    downloadCard(uri);
    return "fallback";
  }

  const appId = process.env.EXPO_PUBLIC_META_APP_ID?.trim();
  if (!appId) {
    await shareCardGeneric(uri);
    return "fallback";
  }

  let isInstagramAvailable = false;
  let Share: typeof import("react-native-share").default;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Conditional native loading also works in Jest's CommonJS runtime.
    Share = require("react-native-share").default;
  } catch {
    await shareCardGeneric(uri);
    return "fallback";
  }

  if (Platform.OS === "android") {
    try {
      ({ isInstalled: isInstagramAvailable } =
        await Share.isPackageInstalled(INSTAGRAM_ANDROID_PACKAGE));
    } catch {
      // The targeted native module may be unavailable in a preview runtime such as Expo Go.
      await shareCardGeneric(uri);
      return "fallback";
    }
  } else if (Platform.OS === "ios") {
    isInstagramAvailable = await Linking.canOpenURL(INSTAGRAM_STORIES_SCHEME);
  }

  if (!isInstagramAvailable) {
    await shareCardGeneric(uri);
    return "fallback";
  }

  const result = await Share.shareSingle({
    appId,
    backgroundImage: uri,
    social: "instagramstories" as Social
  });
  if (Platform.OS === "android" && !result.success) {
    throw new Error(result.message || "Instagram Stories did not open.");
  }
  return "shared";
}

export async function saveCardToGallery(
  uri: string,
  mediaType: "photo" | "video" = "photo"
): Promise<"saved" | "permission-denied"> {
  if (Platform.OS === "web") {
    downloadCard(uri);
    return "saved";
  }

  // The native module is unavailable on web; load it only for a gallery save on device.
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Conditional native loading also works in Jest's CommonJS runtime.
  const MediaLibrary: typeof import("expo-media-library") = require("expo-media-library");
  const permission = await MediaLibrary.requestPermissionsAsync(true, [mediaType]);
  if (!permission.granted) return "permission-denied";

  await MediaLibrary.Asset.create(uri);
  return "saved";
}
