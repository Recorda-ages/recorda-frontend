import React, { useCallback, useEffect, useRef } from "react";
import { StatusBar } from "expo-status-bar";
import { Image, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { queryClient } from "@/app/providers/queryClient";
import { AUTH_ME_QUERY_KEY, getCurrentUser } from "@/features/auth/api/getCurrentUser";
import {
  restoreSavedLanguage,
  syncLanguageWithAccount
} from "@/features/language/languagePreference";
import {
  clearSession,
  getPostAuthDestination,
  type PostAuthDestination
} from "@/features/auth/session";
import { i18n } from "@/i18n";
import { AUTH_TOKEN_KEY } from "@/services/api/authClient";
import { AUTH_TOKEN_QUERY_KEY } from "@/services/api/useAuthImageSource";
import { ApiError } from "@/services/api/errors";
import { secureStorage } from "@/services/storage/secureStorage";

type NavigationProp = NativeStackNavigationProp<RootStackParamList, "Splash">;

type SplashDestination = PostAuthDestination | "Login" | "Welcome";

export const SPLASH_TIMEOUT_MS = 5000;
// No hold: this screen only checks the session, looking exactly like the native splash,
// so the first screen anyone sees is where it leads (the welcome screen without a session).
export const SPLASH_MIN_DURATION_MS = 0;

const SPLASH_ICON = require("../../../../assets/splash-icon.png");
/** Same as the native splash in app.json (`imageWidth` and `backgroundColor`). */
const NATIVE_SPLASH_WIDTH = 220;
const NATIVE_SPLASH_BACKGROUND = "#151515";

export function SplashScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp>();
  const hasNavigated = useRef(false);

  const navigateOnce = useCallback(
    (screen: SplashDestination) => {
      if (hasNavigated.current) {
        return;
      }
      hasNavigated.current = true;
      navigation.replace(screen);
    },
    [navigation]
  );

  useEffect(() => {
    let isActive = true;
    const controller = new AbortController();
    const startedAt = Date.now();

    let timeoutId: ReturnType<typeof setTimeout>;
    let minDurationTimeoutId: ReturnType<typeof setTimeout> | undefined;

    const finish = (screen: SplashDestination) => {
      if (!isActive || hasNavigated.current) {
        return;
      }
      isActive = false;
      clearTimeout(timeoutId);
      controller.abort();

      const remaining = SPLASH_MIN_DURATION_MS - (Date.now() - startedAt);

      if (remaining > 0) {
        minDurationTimeoutId = setTimeout(() => navigateOnce(screen), remaining);
      } else {
        navigateOnce(screen);
      }
    };

    timeoutId = setTimeout(() => {
      finish("Login");
    }, SPLASH_TIMEOUT_MS);

    async function checkSession() {
      try {
        const token = await secureStorage.getItem(AUTH_TOKEN_KEY);
        await restoreSavedLanguage();

        if (!token) {
          // No session: the welcome screen, where a first trend can be made without one.
          finish("Welcome");
          return;
        }

        if (!isActive) {
          return;
        }

        const user = await getCurrentUser(token, controller.signal);

        if (!isActive) {
          return;
        }

        if (user.language) await i18n.changeLanguage(user.language);
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, user);
        // Same as a fresh login: media requests on the first screen go out with the token
        // instead of 401-ing until the cached token query loads.
        queryClient.setQueryData(AUTH_TOKEN_QUERY_KEY, token);
        await syncLanguageWithAccount(user);

        if (!isActive) {
          return;
        }

        finish(getPostAuthDestination(user));
      } catch (error) {
        if (!isActive) {
          return;
        }

        if (error instanceof ApiError && error.status === 401) {
          await clearSession();
        }

        finish("Login");
      }
    }

    void checkSession();

    return () => {
      isActive = false;
      clearTimeout(timeoutId);
      clearTimeout(minDurationTimeoutId);
      controller.abort();
    };
  }, [navigateOnce]);

  return (
    <View
      accessibilityLabel={t("splash.logo")}
      style={styles.container}
      testID="splash-screen-container"
    >
      <StatusBar style="light" />
      <Image resizeMode="contain" source={SPLASH_ICON} style={styles.icon} testID="splash-icon" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: NATIVE_SPLASH_BACKGROUND,
    flex: 1,
    justifyContent: "center"
  },
  icon: {
    height: NATIVE_SPLASH_WIDTH,
    width: NATIVE_SPLASH_WIDTH
  }
});
