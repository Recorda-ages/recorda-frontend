import type { NavigatorScreenParams } from "@react-navigation/native";

import type { FriendsTab } from "@/features/friends/types";

/**
 * Navigation tree:
 *
 *   Root (native stack)
 *   ├─ Splash, auth and onboarding screens
 *   ├─ Main (bottom tabs): first level of the app. Switching tabs never stacks screens.
 *   │  ├─ FeedTab    → FeedStack: Feed › details opened from the feed
 *   │  ├─ TrendsTab  → TrendsStack: the trend of the week and what people are making
 *   │  ├─ CameraTab  → only a button: opens the Creation flow
 *   │  ├─ SearchTab  → SearchStack: people search › profiles
 *   │  └─ ProfileTab → ProfileStack: Profile › settings and details opened from the profile
 *   ├─ Admin (bottom tabs): Reports, Users and Audit log, each with its own stack
 *   ├─ Creation (slides in from the left, over the tabs): Camera › New Recorda review
 *   ├─ ShareCard: covers the tabs when opened from the feed or a Recorda
 *   └─ Trend screens (history, page, response, zoom, editor, weekly reveal): over the tabs, so the
 *      trend flow is the same from the Feed, the profile and notifications
 */

export type TrendBuildParams = {
  trendId: string;
  /**
   * The first trend, made before having an account: the trend comes from the public
   * "trend of the week" and posting leads to sign-up instead of publishing.
   */
  firstTrend?: boolean;
  /** Joining from someone's post: the editor starts with their theme and layout. */
  layout?: "HERO" | "LIST" | "GRID";
  theme?: "COVER" | "PAPER" | "DARK";
  viaResponseId?: string;
  viaUsername?: string;
};

type ShareCardParams = {
  mediaUri: string;
  mediaType: "photo" | "video";
  songTitle: string;
  artistName: string;
  coverUrl: string | null;
  /** The recorda's description; the card can show it as a caption. */
  description?: string | null;
};

/** Screens pushed from either tab, so each tab stack registers them. */
type SharedTabScreens = {
  Friends: { tab?: FriendsTab; userId?: string } | undefined;
  /** A profile's Recordas as a Feed, opened at `recordaId`. */
  ProfileRecordas: { recordaId: string; userId: string; username?: string };
  PublishedRecorda: { postId: string };
  RecordaShare: { postId: string };
  RecordaView: { recordaId: string };
  UserProfile: { userId: string };
};

export type FeedStackParamList = SharedTabScreens & {
  Feed: undefined;
  Notifications: undefined;
  UserSearch: undefined;
};

export type ProfileStackParamList = SharedTabScreens & {
  Account: undefined;
  /** `startAt: "song"` opens straight on the favorite song (from the profile). */
  EditMusicPreferences: { startAt?: "song" } | undefined;
  LanguageSettings: undefined;
  Profile: undefined;
  ProfileCoverEdit: undefined;
  Settings: { notice?: string } | undefined;
  SettingsPending: { destination: "account" | "music" | "language" };
};

export type TrendsStackParamList = SharedTabScreens & {
  Trends: undefined;
};

export type SearchStackParamList = SharedTabScreens & {
  /** The daily "guess the song" side game, opened from the Search tab's card. */
  DailySongGame: undefined;
  /** Who posted the most Recordas, opened from the Search tab's ranking section. */
  Ranking: undefined;
  Search: undefined;
};

/** In the bar's order: Feed, Trends, create, Search, Profile. */
export type MainTabParamList = {
  FeedTab: NavigatorScreenParams<FeedStackParamList> | undefined;
  TrendsTab: NavigatorScreenParams<TrendsStackParamList> | undefined;
  CameraTab: undefined;
  SearchTab: NavigatorScreenParams<SearchStackParamList> | undefined;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

export type CreationStackParamList = {
  Camera: undefined;
  NewRecorda: undefined;
  ShareCard: ShareCardParams;
};

export type AdminReportsStackParamList = {
  AdminReportDetail: { targetId: string; targetType: "RECORDA" | "USER" };
  AdminReports: undefined;
  AdminUserDetail: { userId: string };
};

export type AdminUsersStackParamList = {
  AdminUserDetail: { userId: string };
  AdminUsers: undefined;
};

export type AdminAuditLogStackParamList = {
  AdminAuditLog: undefined;
};

export type AdminTabParamList = {
  AdminAuditLogTab: NavigatorScreenParams<AdminAuditLogStackParamList> | undefined;
  AdminReportsTab: NavigatorScreenParams<AdminReportsStackParamList> | undefined;
  AdminUsersTab: NavigatorScreenParams<AdminUsersStackParamList> | undefined;
};

export type RootRoutesParamList = {
  Admin: NavigatorScreenParams<AdminTabParamList> | undefined;
  Creation: NavigatorScreenParams<CreationStackParamList> | undefined;
  FirstTrend: undefined;
  Login: undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  OnboardingArtists: undefined;
  OnboardingGenres: undefined;
  OnboardingMusic: undefined;
  PasswordRecovery: undefined;
  ShareCard: ShareCardParams;
  SignUpDetails: undefined;
  SignUpHandle: { email: string; name: string; password: string; suggestion: string };
  SignUpIntro: undefined;
  Splash: undefined;
  TrendBuild: TrendBuildParams;
  TrendHistory: undefined;
  TrendPage: { trendId: string };
  TrendResponse: { responseId: string };
  TrendZoom: { responseId: string };
  WeeklyTrend: undefined;
  Welcome: undefined;
};

/**
 * Every route in the app, whatever navigator holds it. Screens type `useNavigation` with
 * it: `navigate(name)` goes to the closest navigator that has `name`, from the current
 * one up to the root, so a details screen pushed from the Feed lands in the Feed's stack.
 */
export type RootStackParamList = RootRoutesParamList &
  MainTabParamList &
  FeedStackParamList &
  ProfileStackParamList &
  SearchStackParamList &
  CreationStackParamList &
  AdminTabParamList &
  AdminReportsStackParamList &
  AdminUsersStackParamList &
  AdminAuditLogStackParamList;
