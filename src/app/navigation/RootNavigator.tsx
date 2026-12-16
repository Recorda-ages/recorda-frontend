import { useEffect, useState } from "react";
import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { PasswordRecoveryScreen } from "@/features/auth/screens/PasswordRecoveryScreen";
import { SignInScreen } from "@/features/auth/screens/SignInScreen";
import { useFeedAudioActions } from "@/features/feed/state/FeedAudioContext";
import {
  FirstTrendScreen,
  SignUpDetailsScreen,
  SignUpHandleScreen,
  SignUpIntroScreen,
  WelcomeScreen
} from "@/features/get-started";
import { OnboardingArtistsRoute } from "@/features/onboarding/screens/OnboardingArtistsRoute";
import { OnboardingGenresRoute } from "@/features/onboarding/screens/OnboardingGenresRoute";
import { OnboardingMusicRoute } from "@/features/onboarding/screens/OnboardingMusicRoute";
import { useRecordaDraft } from "@/features/recorda-creation/context/RecordaDraftContext";
import {
  creationFlowAnimation,
  isInCreationFlow
} from "@/features/recorda-creation/navigation/creationFlow";
import { CameraScreen } from "@/features/recorda-creation/screens/CameraScreen";
import { NewRecordaScreen } from "@/features/recorda-creation/screens/NewRecordaScreen";
import { ShareCardScreen } from "@/features/share/screens/ShareCardScreen";
import { usePushNotifications } from "@/features/push";
import { SplashScreen } from "@/features/splash";
import {
  TrendBuildScreen,
  TrendHistoryScreen,
  TrendPageScreen,
  TrendResponseScreen,
  TrendZoomScreen,
  useWeeklyTrendGate,
  WeeklyTrendScreen
} from "@/features/trends";
import { clearSession } from "@/features/auth/session";
import { onInvalidSession } from "@/services/api/sessionLifecycle";
import { navigationTheme } from "@/theme";

import { AdminTabs } from "./AdminTabs";
import { MainTabs } from "./MainTabs";
import type { CreationStackParamList, RootRoutesParamList, RootStackParamList } from "./types";

export type {
  FeedStackParamList,
  MainTabParamList,
  ProfileStackParamList,
  RootStackParamList
} from "./types";

const Stack = createNativeStackNavigator<RootRoutesParamList>();

/**
 * Since iOS 26 the back gesture also starts from the middle of the screen, so a sideways
 * swipe meant for a card went back instead and lost what had been chosen.
 * The trend builder keeps it from the left edge only (and turns it off on its card step).
 */
const EDGE_BACK_ONLY = { gestureResponseDistance: { end: 32 } } as const;
/** Choosing the share card: no back gesture at all, only the back button leaves. */
const NO_BACK_GESTURE = { gestureEnabled: false } as const;
const CreationStack = createNativeStackNavigator<CreationStackParamList>();

/**
 * The Recorda creation flow, over the whole app (tab bar included). Its screens push from
 * the right as usual; the flow itself comes in from the left (see the `Creation` route).
 */
function CreationNavigator() {
  return (
    // No swipe back inside the flow either: a stray swipe would drop the shot being edited.
    <CreationStack.Navigator screenOptions={{ gestureEnabled: false, headerShown: false }}>
      <CreationStack.Screen name="Camera" component={CameraScreen} />
      <CreationStack.Screen name="NewRecorda" component={NewRecordaScreen} />
      <CreationStack.Screen name="ShareCard" component={ShareCardScreen} />
    </CreationStack.Navigator>
  );
}

export function RootNavigator() {
  const { setActiveRoute } = useFeedAudioActions();
  const { reset: resetRecordaDraft } = useRecordaDraft();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  useEffect(
    () =>
      onInvalidSession(() => {
        void clearSession().then(() => {
          if (navigationRef.isReady()) {
            navigationRef.reset({ index: 0, routes: [{ name: "Login" }] });
          }
        });
      }),
    [navigationRef]
  );
  // A prévia só toca no Feed e nos Detalhes; sair para qualquer outra tela
  // silencia. `onReady` cobre a rota inicial, que `onStateChange` não emite.
  const [currentRoute, setCurrentRoute] = useState<string | undefined>();
  const syncActiveRoute = () => {
    const name = navigationRef.getCurrentRoute()?.name;
    setActiveRoute(name);
    setCurrentRoute(name);
  };
  // The trend of the week opens over the Feed the first time it's seen.
  useWeeklyTrendGate(currentRoute, () => {
    if (navigationRef.isReady()) navigationRef.navigate("WeeklyTrend");
  });
  // Tapping a push opens today's theme (the camera), the trend of the week or the
  // notifications list.
  usePushNotifications(currentRoute, (data) => {
    if (!navigationRef.isReady()) return;
    if (data.type === "WEEKLY_TREND")
      navigationRef.navigate("TrendPage", { trendId: data.trend_id });
    else if (data.type === "NOTIFICATION")
      navigationRef.navigate("Main", { params: { screen: "Notifications" }, screen: "FeedTab" });
    else navigationRef.navigate("Creation");
  });
  const handleStateChange = () => {
    syncActiveRoute();
    // Leaving the creation flow by any path (close button, back gesture, Android back,
    // publish) discards the draft, so an abandoned caption, mentions or song never show
    // up in the next Recorda (FIX-03). Resetting an empty draft is a no-op render.
    if (!isInCreationFlow(navigationRef.getRootState()?.routes ?? [])) resetRecordaDraft();
  };

  return (
    <NavigationContainer
      onReady={syncActiveRoute}
      onStateChange={handleStateChange}
      ref={navigationRef}
      theme={navigationTheme}
    >
      <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="FirstTrend" component={FirstTrendScreen} />
        <Stack.Screen name="SignUpIntro" component={SignUpIntroScreen} />
        <Stack.Screen name="SignUpDetails" component={SignUpDetailsScreen} />
        <Stack.Screen name="SignUpHandle" component={SignUpHandleScreen} />
        <Stack.Screen name="Login" component={SignInScreen} />
        <Stack.Screen name="PasswordRecovery" component={PasswordRecoveryScreen} />
        <Stack.Screen name="OnboardingArtists" component={OnboardingArtistsRoute} />
        <Stack.Screen name="OnboardingGenres" component={OnboardingGenresRoute} />
        <Stack.Screen name="OnboardingMusic" component={OnboardingMusicRoute} />
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Admin" component={AdminTabs} />
        <Stack.Screen
          name="Creation"
          component={CreationNavigator}
          options={({ navigation }) => ({
            // Comes in from the side the camera sits on in the tab bar, relative to the tab
            // it is opened from. Only its close button closes it: no swipe, so a draft is
            // never lost by accident.
            animation: creationFlowAnimation(navigation.getState()),
            gestureEnabled: false
          })}
        />
        <Stack.Screen name="ShareCard" component={ShareCardScreen} options={NO_BACK_GESTURE} />
        <Stack.Screen name="TrendHistory" component={TrendHistoryScreen} />
        <Stack.Screen name="TrendPage" component={TrendPageScreen} />
        <Stack.Screen name="TrendResponse" component={TrendResponseScreen} />
        <Stack.Screen name="TrendBuild" component={TrendBuildScreen} options={EDGE_BACK_ONLY} />
        <Stack.Screen
          name="TrendZoom"
          component={TrendZoomScreen}
          options={{ animation: "fade", presentation: "transparentModal" }}
        />
        <Stack.Screen
          name="WeeklyTrend"
          component={WeeklyTrendScreen}
          options={{ animation: "slide_from_bottom", presentation: "fullScreenModal" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
