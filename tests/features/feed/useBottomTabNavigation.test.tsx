import { act, renderHook } from "@testing-library/react-native";

import {
  routesForTab,
  useBottomTabNavigation
} from "@/features/feed/navigation/useBottomTabNavigation";

const mockNavigate = jest.fn();
const mockReset = jest.fn();
let mockStackState: { index: number; routes: { key: string; name: string; params?: object }[] };

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({
    getState: () => mockStackState,
    navigate: mockNavigate,
    reset: mockReset
  })
}));

const FEED = { key: "feed-1", name: "Feed" as const };
const PROFILE = { key: "profile-1", name: "Profile" as const };

describe("routesForTab", () => {
  it("keeps the existing Feed as the root and drops everything above it", () => {
    const routes = [FEED, PROFILE, { key: "settings-1", name: "Settings" as const }];

    expect(routesForTab(routes, "feed")).toEqual([FEED]);
  });

  it("puts the Profile right on top of the Feed, reusing both when they exist", () => {
    const routes = [
      FEED,
      PROFILE,
      { key: "friends-1", name: "Friends" as const },
      { key: "user-1", name: "UserProfile" as const, params: { userId: "u-2" } }
    ];

    expect(routesForTab(routes, "profile")).toEqual([FEED, PROFILE]);
  });

  it("creates the missing tab screens", () => {
    const routes = [{ key: "view-1", name: "RecordaView" as const }];

    expect(routesForTab(routes, "feed")).toEqual([{ name: "Feed" }]);
    expect(routesForTab(routes, "profile")).toEqual([{ name: "Feed" }, { name: "Profile" }]);
  });

  it("never grows the stack however many times the tabs are switched", () => {
    let routes: ReturnType<typeof routesForTab> = [FEED];

    for (let i = 0; i < 10; i++) {
      routes = routesForTab(routes, i % 2 === 0 ? "profile" : "feed");
    }

    expect(routes).toEqual([FEED]);
    expect(routesForTab(routes, "profile")).toHaveLength(2);
  });
});

describe("useBottomTabNavigation", () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockReset.mockClear();
  });

  it("opens the camera on top of the current screen", () => {
    mockStackState = { index: 0, routes: [FEED] };
    const { result } = renderHook(() => useBottomTabNavigation());

    act(() => result.current("camera"));

    expect(mockNavigate).toHaveBeenCalledWith("Camera");
    expect(mockReset).not.toHaveBeenCalled();
  });

  it("does nothing when the tab is already the one on screen", () => {
    mockStackState = { index: 1, routes: [FEED, PROFILE] };
    const { result } = renderHook(() => useBottomTabNavigation());

    act(() => result.current("profile"));

    expect(mockReset).not.toHaveBeenCalled();
  });

  it("resets the stack to the tab, keeping the screens' keys", () => {
    mockStackState = { index: 2, routes: [FEED, PROFILE, { key: "settings-1", name: "Settings" }] };
    const { result } = renderHook(() => useBottomTabNavigation());

    act(() => result.current("feed"));

    expect(mockReset).toHaveBeenCalledWith({
      index: 0,
      routes: [{ ...FEED, params: undefined }]
    });
  });
});
