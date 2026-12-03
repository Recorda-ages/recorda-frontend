import React, { useCallback, useEffect, useRef } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";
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
import { colors } from "@/theme/colors";
import { fontFamily } from "@/theme/typography";

type NavigationProp = NativeStackNavigationProp<RootStackParamList, "Splash">;

type SplashDestination = PostAuthDestination | "Login" | "Welcome";

export const SPLASH_TIMEOUT_MS = 5000;
// Keeps the splash on screen for at least this long, even when the session
// check resolves almost instantly (e.g. no saved token).
export const SPLASH_MIN_DURATION_MS = 1500;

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
    <View testID="splash-screen-container" style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.brandLockup}>
        <Text style={styles.logoText}>{t("splash.logo")}</Text>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.playbackTrack}
        >
          <View style={styles.playbackProgress} />
          <View style={styles.playbackThumb} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.neutrals[900],
    justifyContent: "center",
    alignItems: "center"
  },
  brandLockup: {
    alignItems: "center",
    transform: [{ translateY: -8 }]
  },
  logoText: {
    color: colors.primary[500],
    fontSize: 54,
    fontFamily: fontFamily.display.boldItalic,
    letterSpacing: -1.5,
    lineHeight: 62
  },
  playbackTrack: {
    width: 82,
    height: 2,
    marginTop: 18,
    borderRadius: 1,
    backgroundColor: colors.neutrals[700],
    position: "relative"
  },
  playbackProgress: {
    width: 34,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.primary[500]
  },
  playbackThumb: {
    position: "absolute",
    left: 31,
    top: -2,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary[500]
  }
});
