import { createBottomTabNavigator, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { VIGNETTE_BASE_COLOR } from "@/components/ui";
import { AccountScreen } from "@/features/account";
import { useSignOut } from "@/features/auth/hooks/useSignOut";
import { FeedScreen, PublishedRecordaScreen, RecordaIntegrationScreen } from "@/features/feed";
import { BottomTabBar, type BottomTab } from "@/features/feed/components/BottomTabBar";
import { FriendsScreen } from "@/features/friends";
import { LanguageSettingsScreen } from "@/features/language";
import { NotificationsScreen } from "@/features/notifications";
import { EditMusicPreferencesRoute } from "@/features/onboarding/screens/EditMusicPreferencesRoute";
import {
  MyProfileScreen,
  ProfileCoverEditScreen,
  ProfileRecordasScreen,
  UserProfileScreen
} from "@/features/profile";
import { RecordaViewScreen } from "@/features/recorda-view";
import { SettingsPendingScreen, SettingsScreen } from "@/features/settings";
import { TrendsScreen } from "@/features/trends";
import { UserSearchScreen } from "@/features/user-search";
import { DailySongGameScreen } from "@/features/daily-song-game";
import { RankingScreen } from "@/features/ranking";
import { useTabBarBandHeight } from "@/hooks/useAppLayout";
import { colors } from "@/theme";

import { pressTab, TabScreenInsets, useSlideTabTransition } from "./tabBar";
import type {
  FeedStackParamList,
  MainTabParamList,
  ProfileStackParamList,
  SearchStackParamList,
  TrendsStackParamList
} from "./types";

const Tab = createBottomTabNavigator<MainTabParamList>();
const FeedStack = createNativeStackNavigator<FeedStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();
const TrendsStack = createNativeStackNavigator<TrendsStackParamList>();
const SearchStack = createNativeStackNavigator<SearchStackParamList>();

const TAB_ROUTES: Record<BottomTab, keyof MainTabParamList> = {
  camera: "CameraTab",
  feed: "FeedTab",
  profile: "ProfileTab",
  search: "SearchTab",
  trends: "TrendsTab"
};

const TABS_BY_ROUTE: Record<keyof MainTabParamList, BottomTab> = {
  CameraTab: "camera",
  FeedTab: "feed",
  ProfileTab: "profile",
  SearchTab: "search",
  TrendsTab: "trends"
};

/** Editing screens that take the whole screen: their own button sits where the bar would. */
const SCREENS_WITHOUT_TAB_BAR = new Set(["EditMusicPreferences", "ProfileCoverEdit"]);

function MainTabBar(props: BottomTabBarProps) {
  const focusedRoute = props.state.routes[props.state.index];
  const focused = focusedRoute.name as keyof MainTabParamList;
  const nested = getFocusedRouteNameFromRoute(focusedRoute);
  if (nested && SCREENS_WITHOUT_TAB_BAR.has(nested)) return null;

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

/**
 * The tab bar floats over the bottom band of every tab screen. Stacked screens end above
 * that band and fill it with the app background, so the pill always sits on the screen's
 * own color. The Feed is the exception (see its options).
 */
function useTabStackScreenOptions() {
  const bandHeight = useTabBarBandHeight();
  return {
    contentStyle: { backgroundColor: colors.neutrals[900], paddingBottom: bandHeight },
    headerShown: false
  };
}

/**
 * For the SCREENS_WITHOUT_TAB_BAR: they paint down to the bottom edge; their own
 * SafeAreaView keeps the buttons above the home indicator.
 */
const FULL_SCREEN_OPTIONS = { contentStyle: { backgroundColor: colors.neutrals[900] } };

/**
 * The Feed, and the profile Recordas shown as a Feed, paint their background down to the
 * bottom edge, under the tab bar, and lay themselves out around the bar.
 */
// The Feed paints its background down to the bottom edge, under the tab bar.
const FEED_LIKE_OPTIONS = { contentStyle: { backgroundColor: VIGNETTE_BASE_COLOR } };

function FeedStackNavigator() {
  const screenOptions = useTabStackScreenOptions();

  return (
    <FeedStack.Navigator screenOptions={screenOptions}>
      <FeedStack.Screen name="Feed" component={FeedScreen} options={FEED_LIKE_OPTIONS} />
      <FeedStack.Screen name="Notifications" component={NotificationsScreen} />
      <FeedStack.Screen name="UserSearch" component={UserSearchScreen} />
      <FeedStack.Screen name="PublishedRecorda" component={PublishedRecordaScreen} />
      <FeedStack.Screen
        name="ProfileRecordas"
        component={ProfileRecordasScreen}
        options={FEED_LIKE_OPTIONS}
      />
      <FeedStack.Screen name="UserProfile" component={UserProfileScreen} />
      <FeedStack.Screen name="Friends" component={FriendsScreen} />
      <FeedStack.Screen name="RecordaShare" component={RecordaIntegrationScreen} />
      <FeedStack.Screen name="RecordaView" component={RecordaViewScreen} />
    </FeedStack.Navigator>
  );
}

/** The Trends tab's root; trend posts and pages open on the root stack, over the tabs. */
function TrendsStackNavigator() {
  const screenOptions = useTabStackScreenOptions();

  return (
    <TrendsStack.Navigator screenOptions={screenOptions}>
      <TrendsStack.Screen
        name="Trends"
        component={TrendsScreen}
        // The band under the bar takes the Trends screen's own (darker) background.
        options={{
          contentStyle: { ...screenOptions.contentStyle, backgroundColor: VIGNETTE_BASE_COLOR }
        }}
      />
      <TrendsStack.Screen name="PublishedRecorda" component={PublishedRecordaScreen} />
      <TrendsStack.Screen
        name="ProfileRecordas"
        component={ProfileRecordasScreen}
        options={FEED_LIKE_OPTIONS}
      />
      <TrendsStack.Screen name="UserProfile" component={UserProfileScreen} />
      <TrendsStack.Screen name="Friends" component={FriendsScreen} />
      <TrendsStack.Screen name="RecordaShare" component={RecordaIntegrationScreen} />
      <TrendsStack.Screen name="RecordaView" component={RecordaViewScreen} />
    </TrendsStack.Navigator>
  );
}

function SearchRoute() {
  return <UserSearchScreen asTab />;
}

function SearchStackNavigator() {
  const screenOptions = useTabStackScreenOptions();

  return (
    <SearchStack.Navigator screenOptions={screenOptions}>
      <SearchStack.Screen name="Search" component={SearchRoute} />
      <SearchStack.Screen name="Ranking" component={RankingScreen} />
      <SearchStack.Screen
        name="DailySongGame"
        component={DailySongGameScreen}
        options={{ gestureEnabled: false }}
      />
      <SearchStack.Screen name="PublishedRecorda" component={PublishedRecordaScreen} />
      <SearchStack.Screen
        name="ProfileRecordas"
        component={ProfileRecordasScreen}
        options={FEED_LIKE_OPTIONS}
      />
      <SearchStack.Screen name="UserProfile" component={UserProfileScreen} />
      <SearchStack.Screen name="Friends" component={FriendsScreen} />
      <SearchStack.Screen name="RecordaShare" component={RecordaIntegrationScreen} />
      <SearchStack.Screen name="RecordaView" component={RecordaViewScreen} />
    </SearchStack.Navigator>
  );
}

function ProfileStackNavigator() {
  const screenOptions = useTabStackScreenOptions();

  return (
    <ProfileStack.Navigator screenOptions={screenOptions}>
      <ProfileStack.Screen name="Profile" component={MyProfileScreen} />
      <ProfileStack.Screen
        name="ProfileRecordas"
        component={ProfileRecordasScreen}
        options={FEED_LIKE_OPTIONS}
      />
      <ProfileStack.Screen
        name="ProfileCoverEdit"
        component={ProfileCoverEditScreen}
        options={FULL_SCREEN_OPTIONS}
      />
      <ProfileStack.Screen name="Settings" component={SettingsRoute} />
      <ProfileStack.Screen name="SettingsPending" component={SettingsPendingScreen} />
      <ProfileStack.Screen
        name="EditMusicPreferences"
        component={EditMusicPreferencesRoute}
        options={FULL_SCREEN_OPTIONS}
      />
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
 * The routes follow the bar's order: Home, Trends, create, Search, Profile.
 */
export function MainTabs() {
  const slideTransition = useSlideTabTransition();

  return (
    <Tab.Navigator
      // Back from any tab returns to the Feed; never to the camera placeholder.
      backBehavior="initialRoute"
      initialRouteName="FeedTab"
      screenLayout={({ children }) => <TabScreenInsets>{children}</TabScreenInsets>}
      screenOptions={{ ...slideTransition, headerShown: false }}
      tabBar={(props) => <MainTabBar {...props} />}
    >
      <Tab.Screen name="FeedTab" component={FeedStackNavigator} />
      <Tab.Screen name="TrendsTab" component={TrendsStackNavigator} />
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
      <Tab.Screen name="SearchTab" component={SearchStackNavigator} />
      <Tab.Screen name="ProfileTab" component={ProfileStackNavigator} />
    </Tab.Navigator>
  );
}
