import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText } from "@/components/ui";
import { fontFamily } from "@/theme";

import { getStartedService } from "../api/getStartedService";
import { AlbumWall } from "../components/AlbumWall";
import { GetStartedButton } from "../components/GetStartedButton";

/** The wordmark; a brand name, not copy to translate. */
const WORDMARK = "recorda.";

/**
 * First screen for anyone without a session: a wall of album covers, the app's promise and
 * the way in. Starting leads to the trend of the week, made before any account exists;
 * people who already have one go straight to sign-in.
 */
export function WelcomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const covers = useQuery({
    queryFn: ({ signal }) => getStartedService.getWelcomeCovers(signal),
    queryKey: ["get-started", "covers"],
    retry: false,
    staleTime: Infinity
  });

  return (
    <View style={styles.screen} testID="welcome-screen">
      <StatusBar style="light" />
      <AlbumWall covers={covers.data ?? []} />
      <LinearGradient
        colors={["rgba(12,12,12,0.15)", "rgba(12,12,12,0.6)", "#0C0C0C"]}
        locations={[0, 0.38, 0.62]}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView edges={["bottom"]} style={styles.safe}>
        <View style={styles.content}>
          <AppText style={styles.wordmark}>{WORDMARK}</AppText>
          <AppText accessibilityRole="header" style={styles.title}>
            {t("getStarted.welcome.title")}
          </AppText>
          <AppText style={styles.subtitle}>{t("getStarted.welcome.subtitle")}</AppText>
          <GetStartedButton
            label={t("getStarted.welcome.start")}
            onPress={() => navigation.navigate("FirstTrend")}
            style={styles.start}
            testID="welcome-start"
          />
          <GetStartedButton
            label={t("getStarted.welcome.signIn")}
            onPress={() => navigation.navigate("Login")}
            testID="welcome-sign-in"
            variant="ghost"
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 24,
    paddingHorizontal: 24
  },
  safe: {
    flex: 1,
    justifyContent: "flex-end"
  },
  screen: {
    backgroundColor: "#0C0C0C",
    flex: 1,
    overflow: "hidden"
  },
  start: {
    marginBottom: 4,
    marginTop: 28
  },
  subtitle: {
    color: "#BFBFBF",
    fontFamily: fontFamily.primary.regular,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 14
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 32,
    letterSpacing: -0.64,
    lineHeight: 33,
    marginTop: 18
  },
  wordmark: {
    color: "#00E2A9",
    fontFamily: fontFamily.display.bold,
    fontSize: 30
  }
});
