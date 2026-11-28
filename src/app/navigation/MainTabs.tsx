import { createBottomTabNavigator, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { AccountScreen } from "@/features/account";
import { useSignOut } from "@/features/auth/hooks/useSignOut";
import { FeedScreen, PublishedRecordaScreen, RecordaIntegrationScreen } from "@/features/feed";
import { BottomTabBar, type BottomTab } from "@/features/feed/components/BottomTabBar";
import { FriendsScreen } from "@/features/friends";
import { LanguageSettingsScreen } from "@/features/language";
import { NotificationsScreen } from "@/features/notifications";
import { EditMusicPreferencesRoute } from "@/features/onboarding/screens/EditMusicPreferencesRoute";
import { MyProfileScreen, UserProfileScreen } from "@/features/profile";
import { RecordaViewScreen } from "@/features/recorda-view";
import { SettingsPendingScreen, SettingsScreen } from "@/features/settings";
import { UserSearchScreen } from "@/features/user-search";

import { pressTab, TabScreenInsets, useSlideTabTransition } from "./tabBar";
import type { FeedStackParamList, MainTabParamList, ProfileStackParamList } from "./types";

const Tab = createBottomTabNavigator<MainTabParamList>();
const FeedStack = createNativeStackNavigator<FeedStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

const TAB_ROUTES: Record<BottomTab, keyof MainTabParamList> = {
  camera: "CameraTab",
  feed: "FeedTab",
  profile: "ProfileTab"
};

const TABS_BY_ROUTE: Record<keyof MainTabParamList, BottomTab> = {
  CameraTab: "camera",
  FeedTab: "feed",
  ProfileTab: "profile"
};

function MainTabBar(props: BottomTabBarProps) {
  const focused = props.state.routes[props.state.index].name as keyof MainTabParamList;

  return (
    <BottomTabBar
      activeTab={TABS_BY_ROUTE[focused]}
      onPress={(tab) => pressTab(props, TAB_ROUTES[tab])}
    />
  );
}

function SettingsRoute() {
  const signOut = useSignOut();
  return <SettingsScreen onSignOut={signOut} />;
}

function FeedStackNavigator() {
  return (
    <FeedStack.Navigator screenOptions={{ headerShown: false }}>
      <FeedStack.Screen name="Feed" component={FeedScreen} />
      <FeedStack.Screen name="Notifications" component={NotificationsScreen} />
      <FeedStack.Screen name="UserSearch" component={UserSearchScreen} />
      <FeedStack.Screen name="PublishedRecorda" component={PublishedRecordaScreen} />
      <FeedStack.Screen name="UserProfile" component={UserProfileScreen} />
      <FeedStack.Screen name="Friends" component={FriendsScreen} />
      <FeedStack.Screen name="RecordaShare" component={RecordaIntegrationScreen} />
      <FeedStack.Screen name="RecordaView" component={RecordaViewScreen} />
    </FeedStack.Navigator>
  );
}

function ProfileStackNavigator() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="Profile" component={MyProfileScreen} />
      <ProfileStack.Screen name="Settings" component={SettingsRoute} />
      <ProfileStack.Screen name="SettingsPending" component={SettingsPendingScreen} />
      <ProfileStack.Screen name="EditMusicPreferences" component={EditMusicPreferencesRoute} />
      <ProfileStack.Screen name="Account" component={AccountScreen} />
      <ProfileStack.Screen name="LanguageSettings" component={LanguageSettingsScreen} />
      <ProfileStack.Screen name="PublishedRecorda" component={PublishedRecordaScreen} />
      <ProfileStack.Screen name="UserProfile" component={UserProfileScreen} />
      <ProfileStack.Screen name="Friends" component={FriendsScreen} />
      <ProfileStack.Screen name="RecordaShare" component={RecordaIntegrationScreen} />
      <ProfileStack.Screen name="RecordaView" component={RecordaViewScreen} />
    </ProfileStack.Navigator>
  );
}

/** Never shown: pressing the camera tab opens the creation flow instead. */
function CameraTabPlaceholder() {
  return null;
}

/**
 * First level of the app. Each tab is a root with its own stack: switching tabs slides
 * between them like pages, without stacking anything, and every tab keeps its screens
 * and scroll position. Pressing the active tab again goes back to its root.
 */
export function MainTabs() {
  const slideTransition = useSlideTabTransition();

  return (
    <Tab.Navigator
      // Back from Profile returns to the Feed; never to the camera placeholder, which is
      // the first route only to sit first in the bar.
      backBehavior="initialRoute"
      initialRouteName="FeedTab"
      screenLayout={({ children }) => <TabScreenInsets>{children}</TabScreenInsets>}
      screenOptions={{ ...slideTransition, headerShown: false }}
      tabBar={(props) => <MainTabBar {...props} />}
    >
      <Tab.Screen
        name="CameraTab"
        component={CameraTabPlaceholder}
        listeners={({ navigation }) => ({
          tabPress: (event) => {
            // The camera is not a tab: it opens the creation flow over everything.
            event.preventDefault();
            navigation.getParent()?.navigate("Creation");
          }
        })}
      />
      <Tab.Screen name="FeedTab" component={FeedStackNavigator} />
      <Tab.Screen name="ProfileTab" component={ProfileStackNavigator} />
    </Tab.Navigator>
  );
}
