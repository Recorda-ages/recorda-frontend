import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type {
  NavigationContainerRefWithCurrent,
  NavigationState,
  PartialState
} from "@react-navigation/native";

import { RootNavigator } from "@/app/navigation/RootNavigator";
import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppProviders } from "@/app/providers/AppProviders";
import { i18n } from "@/i18n";

/**
 * The real navigators and tab bars, with stub screens: what is checked here is the
 * navigation structure. Each stub keeps a counter in local state, so a counter that
 * survives a tab switch proves the screen stayed mounted instead of being recreated.
 */

let mockNavigationRef: NavigationContainerRefWithCurrent<RootStackParamList>;
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useNavigationContainerRef: () => {
      mockNavigationRef = actual.useNavigationContainerRef();
      return mockNavigationRef;
    }
  };
});

jest.mock("@/services/storage", () => ({
  secureStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    removeItem: jest.fn().mockResolvedValue(undefined),
    setItem: jest.fn()
  }
}));

type Nav = { navigate: (...args: unknown[]) => void; replace: (name: string) => void };
type ShowTab = (tab: string) => void;
type Action = (navigation: Nav, showTab: ShowTab) => void;

function mockStubScreen(name: string, actions: Record<string, Action> = {}) {
  return function StubScreen() {
    const { useState } = jest.requireActual("react");
    const { useNavigation } = jest.requireActual("@react-navigation/native");
    const { useBottomTabNavigation } = jest.requireActual(
      "@/features/feed/navigation/useBottomTabNavigation"
    );
    const { AppText, Button } = jest.requireActual("@/components/ui");
    const navigation = useNavigation();
    const showTab = useBottomTabNavigation();
    const [count, setCount] = useState(0);
    return (
      <>
        <AppText testID={`${name}-count`}>{`${name}:${count}`}</AppText>
        <Button label={`${name} bump`} onPress={() => setCount((value: number) => value + 1)} />
        {Object.entries(actions).map(([label, action]) => (
          <Button key={label} label={label} onPress={() => action(navigation, showTab)} />
        ))}
      </>
    );
  };
}

jest.mock("@/features/splash", () => ({
  SplashScreen: mockStubScreen("splash", {
    "Enter app": (nav: Nav) => nav.replace("Main"),
    "Enter admin": (nav: Nav) => nav.replace("Admin")
  })
}));
jest.mock("@/features/feed", () => ({
  ...jest.requireActual("@/features/feed"),
  FeedScreen: mockStubScreen("feed", {
    "Open recorda": (nav: Nav) => nav.navigate("PublishedRecorda", { postId: "p-1" }, { pop: true })
  }),
  PublishedRecordaScreen: mockStubScreen("recorda", {
    "Open author": (nav: Nav) => nav.navigate("UserProfile", { userId: "u-1" }, { pop: true })
  }),
  RecordaIntegrationScreen: mockStubScreen("recorda-share")
}));
jest.mock("@/features/profile", () => ({
  MyProfileScreen: mockStubScreen("profile", {
    "Open settings": (nav: Nav) => nav.navigate("Settings"),
    "Edit cover": (nav: Nav) => nav.navigate("ProfileCoverEdit"),
    "Create recorda": (nav: Nav) => nav.navigate("Creation")
  }),
  ProfileCoverEditScreen: mockStubScreen("profile-cover-edit"),
  ProfileRecordasScreen: mockStubScreen("profile-recordas"),
  UserProfileScreen: mockStubScreen("user-profile", {
    "Show own profile": (_nav: Nav, showTab: ShowTab) => showTab("profile")
  })
}));
jest.mock("@/features/trends", () => ({
  ...jest.requireActual("@/features/trends"),
  TrendsScreen: mockStubScreen("trends")
}));
jest.mock("@/features/user-search", () => ({
  UserSearchScreen: mockStubScreen("search", {
    "Open person": (nav: Nav) => nav.navigate("UserProfile", { userId: "u-2" }, { pop: true })
  })
}));
jest.mock("@/features/settings", () => ({
  SettingsPendingScreen: mockStubScreen("settings-pending"),
  SettingsScreen: mockStubScreen("settings")
}));
jest.mock("@/features/recorda-creation/screens/CameraScreen", () => ({
  CameraScreen: mockStubScreen("camera", {
    Continue: (nav: Nav) => nav.navigate("NewRecorda"),
    "Finish on feed": (_nav: Nav, showTab: ShowTab) => showTab("feed")
  })
}));
jest.mock("@/features/recorda-creation/screens/NewRecordaScreen", () => ({
  NewRecordaScreen: mockStubScreen("new-recorda")
}));
jest.mock("@/features/admin", () => {
  const actual = jest.requireActual("@/features/admin");
  return {
    ...actual,
    AdminAccessGuard: ({ children }: { children: unknown }) => children,
    AdminAuditLogScreen: mockStubScreen("admin-audit"),
    AdminReportDetailScreen: mockStubScreen("admin-report-detail"),
    AdminReportsScreen: mockStubScreen("admin-reports", {
      "Open report": (nav: Nav) =>
        nav.navigate("AdminReportDetail", { targetId: "r-1", targetType: "RECORDA" })
    })
  };
});
jest.mock("@/features/admin/users/screens/AdminUsersScreen", () => ({
  AdminUsersScreen: mockStubScreen("admin-users")
}));

type AnyState = NavigationState | PartialState<NavigationState> | undefined;

const rootRoutes = () => mockNavigationRef.getRootState()?.routes.map((route) => route.name);

function tabsState(name: "Main" | "Admin"): AnyState {
  return mockNavigationRef.getRootState()?.routes.find((route) => route.name === name)?.state;
}

function focusedTab(name: "Main" | "Admin") {
  const state = tabsState(name);
  return state?.routes[state.index ?? 0]?.name;
}

/** Route names in a tab's stack, or [] while the tab was never opened. */
function tabStack(tab: string, tabs: "Main" | "Admin" = "Main") {
  const stack = tabsState(tabs)?.routes.find((route) => route.name === tab)?.state;
  return stack?.routes.map((route) => route.name) ?? [];
}

const currentRoute = () => mockNavigationRef.getCurrentRoute()?.name;

async function press(label: string) {
  await act(async () => fireEvent.press(screen.getByRole("button", { name: label })));
}

async function pressTab(testID: string) {
  await act(async () => fireEvent.press(screen.getByTestId(testID)));
  // A press on the active tab pops its stack in the next frame.
  await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
}

async function renderApp(entry: "Enter app" | "Enter admin" = "Enter app") {
  render(
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
  await press(entry);
}

beforeEach(async () => {
  await i18n.changeLanguage("pt-BR");
});

describe("main tabs", () => {
  it("opens the Feed as the first level, with no history below it", async () => {
    await renderApp();

    expect(rootRoutes()).toEqual(["Main"]);
    expect(focusedTab("Main")).toBe("FeedTab");
    expect(tabStack("FeedTab")).toEqual(["Feed"]);
    expect(mockNavigationRef.canGoBack()).toBe(false);
  });

  it("switches tabs without stacking screens and keeps each tab's screens mounted", async () => {
    await renderApp();
    await press("feed bump");
    await press("Open recorda");
    await pressTab("tab-bar-profile");
    await press("Open settings");
    await press("settings bump");

    for (let i = 0; i < 25; i++) {
      await pressTab("tab-bar-feed");
      expect(currentRoute()).toBe("PublishedRecorda");
      await pressTab("tab-bar-profile");
      expect(currentRoute()).toBe("Settings");
    }

    expect(rootRoutes()).toEqual(["Main"]);
    expect(tabStack("FeedTab")).toEqual(["Feed", "PublishedRecorda"]);
    expect(tabStack("ProfileTab")).toEqual(["Profile", "Settings"]);
    // Same instances: the local state survived every switch.
    expect(screen.getByTestId("settings-count")).toHaveTextContent("settings:1");
    expect(screen.getByTestId("feed-count", { includeHiddenElements: true })).toHaveTextContent(
      "feed:1"
    );
  });

  it("hides the tab bar on the full-screen editors and brings it back on the way out", async () => {
    await renderApp();
    await pressTab("tab-bar-profile");
    await press("Edit cover");

    expect(currentRoute()).toBe("ProfileCoverEdit");
    expect(screen.queryByTestId("tab-bar-profile")).toBeNull();

    await act(async () => mockNavigationRef.goBack());
    expect(screen.getByTestId("tab-bar-profile")).toBeTruthy();
  });

  it("takes the active tab back to its root when it is pressed again", async () => {
    await renderApp();
    await press("feed bump");
    await press("Open recorda");
    await press("Open author");
    expect(tabStack("FeedTab")).toEqual(["Feed", "PublishedRecorda", "UserProfile"]);

    await pressTab("tab-bar-feed");

    expect(tabStack("FeedTab")).toEqual(["Feed"]);
    expect(screen.getByTestId("feed-count")).toHaveTextContent("feed:1");
  });

  it("has Trends and Search as tabs of their own, in the bar's order", async () => {
    await renderApp();
    const order = [
      "tab-bar-feed",
      "tab-bar-trends",
      "tab-bar-camera",
      "tab-bar-search",
      "tab-bar-profile"
    ];
    const bar = screen.getAllByTestId(/^tab-bar-/).map((node) => node.props.testID);
    expect(bar).toEqual(order);

    await pressTab("tab-bar-trends");
    expect(focusedTab("Main")).toBe("TrendsTab");
    expect(tabStack("TrendsTab")).toEqual(["Trends"]);

    await pressTab("tab-bar-search");
    await press("Open person");
    expect(tabStack("SearchTab")).toEqual(["Search", "UserProfile"]);

    await pressTab("tab-bar-trends");
    await pressTab("tab-bar-search");
    expect(currentRoute()).toBe("UserProfile");
    expect(rootRoutes()).toEqual(["Main"]);

    await pressTab("tab-bar-search");
    expect(tabStack("SearchTab")).toEqual(["Search"]);
  });

  it("goes back from the Profile root to the Feed, never to the camera", async () => {
    await renderApp();
    await pressTab("tab-bar-profile");

    await act(async () => mockNavigationRef.goBack());

    expect(rootRoutes()).toEqual(["Main"]);
    expect(currentRoute()).toBe("Feed");
    expect(mockNavigationRef.canGoBack()).toBe(false);
  });

  it("shows another tab's root from inside a screen, leaving the current tab as it was", async () => {
    await renderApp();
    await pressTab("tab-bar-profile");
    await press("Open settings");
    await pressTab("tab-bar-feed");
    await press("Open recorda");
    await press("Open author");

    await press("Show own profile");

    expect(rootRoutes()).toEqual(["Main"]);
    expect(focusedTab("Main")).toBe("ProfileTab");
    expect(tabStack("ProfileTab")).toEqual(["Profile"]);
    expect(tabStack("FeedTab")).toEqual(["Feed", "PublishedRecorda", "UserProfile"]);
  });
});

describe("camera", () => {
  it("opens the creation flow over the tabs and closes back to the same screen", async () => {
    await renderApp();
    await pressTab("tab-bar-profile");
    await press("Open settings");

    await pressTab("tab-bar-camera");

    expect(rootRoutes()).toEqual(["Main", "Creation"]);
    expect(currentRoute()).toBe("Camera");
    // The camera is never a tab: the tabs below are untouched.
    expect(focusedTab("Main")).toBe("ProfileTab");
    expect(tabStack("ProfileTab")).toEqual(["Profile", "Settings"]);

    await press("Continue");
    expect(currentRoute()).toBe("NewRecorda");
    await act(async () => mockNavigationRef.goBack());
    await act(async () => mockNavigationRef.goBack());

    expect(rootRoutes()).toEqual(["Main"]);
    expect(currentRoute()).toBe("Settings");
  });

  it("never piles up, however many times it is opened and closed", async () => {
    await renderApp();

    for (let i = 0; i < 25; i++) {
      await pressTab("tab-bar-camera");
      expect(rootRoutes()).toEqual(["Main", "Creation"]);
      await act(async () => mockNavigationRef.goBack());
      expect(rootRoutes()).toEqual(["Main"]);
    }
    expect(tabStack("FeedTab")).toEqual(["Feed"]);
  });

  it("opens from inside a tab screen as well", async () => {
    await renderApp();
    await pressTab("tab-bar-profile");

    await press("Create recorda");

    expect(rootRoutes()).toEqual(["Main", "Creation"]);
    expect(currentRoute()).toBe("Camera");
  });

  it("can finish on the Feed root, closing the flow (as publishing does)", async () => {
    await renderApp();
    await press("Open recorda");
    await pressTab("tab-bar-profile");
    await pressTab("tab-bar-camera");

    await press("Finish on feed");

    expect(rootRoutes()).toEqual(["Main"]);
    expect(focusedTab("Main")).toBe("FeedTab");
    expect(tabStack("FeedTab")).toEqual(["Feed"]);
  });
});

describe("admin tabs", () => {
  it("switches sections without stacking screens and keeps each section's history", async () => {
    await renderApp("Enter admin");
    await press("Open report");
    const tabs = () => within(screen.getByTestId("admin-bottom-navigation")).getAllByRole("tab");

    for (let i = 0; i < 10; i++) {
      await act(async () => fireEvent.press(tabs()[1]));
      expect(focusedTab("Admin")).toBe("AdminUsersTab");
      await act(async () => fireEvent.press(tabs()[2]));
      expect(focusedTab("Admin")).toBe("AdminAuditLogTab");
      await act(async () => fireEvent.press(tabs()[0]));
      expect(currentRoute()).toBe("AdminReportDetail");
    }

    expect(rootRoutes()).toEqual(["Admin"]);
    expect(tabStack("AdminReportsTab", "Admin")).toEqual(["AdminReports", "AdminReportDetail"]);
    expect(tabStack("AdminUsersTab", "Admin")).toEqual(["AdminUsers"]);
  });
});
