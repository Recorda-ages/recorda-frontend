import { useEffect } from "react";
import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { PasswordRecoveryScreen } from "@/features/auth/screens/PasswordRecoveryScreen";
import { SignInScreen } from "@/features/auth/screens/SignInScreen";
import { SignUpScreen } from "@/features/auth/screens/SignUpScreen";
import { useFeedAudioActions } from "@/features/feed/state/FeedAudioContext";
import { OnboardingArtistsRoute } from "@/features/onboarding/screens/OnboardingArtistsRoute";
import { OnboardingGenresRoute } from "@/features/onboarding/screens/OnboardingGenresRoute";
import { OnboardingMusicRoute } from "@/features/onboarding/screens/OnboardingMusicRoute";
import { useRecordaDraft } from "@/features/recorda-creation/context/RecordaDraftContext";
import { isInCreationFlow } from "@/features/recorda-creation/navigation/creationFlow";
import { CameraScreen } from "@/features/recorda-creation/screens/CameraScreen";
import { PreviewScreen } from "@/features/recorda-creation/screens/PreviewScreen";
import { RecordaDetailsScreen } from "@/features/recorda-creation/screens/RecordaDetailsScreen";
import { RecordaMusicScreen } from "@/features/recorda-creation/screens/RecordaMusicScreen";
import { ShareCardScreen } from "@/features/share/screens/ShareCardScreen";
import { SplashScreen } from "@/features/splash";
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
const CreationStack = createNativeStackNavigator<CreationStackParamList>();

/**
 * The Recorda creation flow, over the whole app (tab bar included). Its screens push from
 * the right as usual; the flow itself comes in from the left (see the `Creation` route).
 */
function CreationNavigator() {
  return (
    <CreationStack.Navigator screenOptions={{ headerShown: false }}>
      <CreationStack.Screen name="Camera" component={CameraScreen} />
      <CreationStack.Screen name="Preview" component={PreviewScreen} />
      <CreationStack.Screen name="RecordaMusic" component={RecordaMusicScreen} />
      <CreationStack.Screen name="RecordaDetails" component={RecordaDetailsScreen} />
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
  const syncActiveRoute = () => setActiveRoute(navigationRef.getCurrentRoute()?.name);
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
        <Stack.Screen name="SignUp" component={SignUpScreen} />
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
          options={{
            // As in Instagram, the camera sits to the left of the app: it slides in from
            // the left pushing everything to the right, and a swipe to the left anywhere
            // on it (or the close button) slides it back out.
            animation: "slide_from_left",
            animationMatchesGesture: true,
            fullScreenGestureEnabled: true
          }}
        />
        <Stack.Screen name="ShareCard" component={ShareCardScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
