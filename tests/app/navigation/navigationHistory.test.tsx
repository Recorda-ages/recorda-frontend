import { act, renderHook } from "@testing-library/react-native";
import { CommonActions, StackActions, StackRouter } from "@react-navigation/routers";

import { useBottomTabNavigation } from "@/features/feed/navigation/useBottomTabNavigation";
import { useAdminTabNavigation } from "@/features/admin/navigation/useAdminTabNavigation";

const options = {
  routeNames: [
    "Feed",
    "Profile",
    "Camera",
    "Preview",
    "RecordaMusic",
    "RecordaDetails",
    "UserProfile",
    "PublishedRecorda",
    "Friends",
    "Login",
    "SignUp",
    "PasswordRecovery",
    "AdminReports",
    "AdminUsers",
    "AdminAuditLog",
    "AdminReportDetail",
    "AdminUserDetail"
  ],
  routeParamList: {},
  routeGetIdList: {}
};
const router = StackRouter({ initialRouteName: "Feed" });
let mockState = router.getInitialState(options);
function dispatch(action: Parameters<typeof router.getStateForAction>[1]) {
  const next = router.getStateForAction(mockState, action, options);
  if (!next) throw new Error(`Unhandled action: ${action.type}`);
  mockState = router.getRehydratedState(next, options);
}
const mockNavigation = {
  getState: () => mockState,
  navigate: (...args: Parameters<typeof CommonActions.navigate>) =>
    dispatch(CommonActions.navigate(...args)),
  reset: (state: Parameters<typeof CommonActions.reset>[0]) => dispatch(CommonActions.reset(state))
};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNavigation
}));
const names = () => mockState.routes.map(({ name }) => name);

beforeEach(() => {
  mockState = router.getInitialState(options);
});

it("bounds repeated tab changes and closes the camera back to its origin", () => {
  const { result } = renderHook(() => useBottomTabNavigation());
  const feedKey = mockState.routes[0].key;
  for (let i = 0; i < 100; i++) {
    act(() => result.current("profile"));
    expect(names()).toEqual(["Feed", "Profile"]);
    act(() => result.current("camera"));
    dispatch(CommonActions.navigate("Preview", { uri: "photo.jpg", type: "photo" }));
    dispatch(CommonActions.goBack());
    dispatch(CommonActions.goBack());
    expect(names()).toEqual(["Feed", "Profile"]);
    act(() => result.current("feed"));
    expect(names()).toEqual(["Feed"]);
    expect(mockState.routes[0].key).toBe(feedKey);
  }
});

it("reuses details during profile/recorda cycles, updates parameters and preserves Back", () => {
  dispatch(CommonActions.navigate("UserProfile", { userId: "u-1" }, { pop: true }));
  const profileKey = mockState.routes[1].key;
  for (let i = 0; i < 100; i++) {
    dispatch(CommonActions.navigate("PublishedRecorda", { postId: `post-${i}` }, { pop: true }));
    expect(names()).toEqual(["Feed", "UserProfile", "PublishedRecorda"]);
    dispatch(CommonActions.navigate("UserProfile", { userId: `user-${i}` }, { pop: true }));
    expect(names()).toEqual(["Feed", "UserProfile"]);
    expect(mockState.routes[1]).toMatchObject({ key: profileKey, params: { userId: `user-${i}` } });
  }
  dispatch(CommonActions.goBack());
  expect(names()).toEqual(["Feed"]);
});

it("returns to a recorda opened before its author without duplicating either screen", () => {
  dispatch(CommonActions.navigate("PublishedRecorda", { postId: "p-1" }, { pop: true }));
  const key = mockState.routes[1].key;
  dispatch(CommonActions.navigate("UserProfile", { userId: "u-1" }, { pop: true }));
  dispatch(CommonActions.navigate("PublishedRecorda", { postId: "p-2" }, { pop: true }));
  expect(names()).toEqual(["Feed", "PublishedRecorda"]);
  expect(mockState.routes[1]).toMatchObject({ key, params: { postId: "p-2" } });
});

it("keeps admin sections at one root and removes their detail history", () => {
  dispatch(CommonActions.reset({ index: 0, routes: [{ name: "AdminReports" }] }));
  const { result } = renderHook(() => useAdminTabNavigation());
  for (let i = 0; i < 100; i++) {
    dispatch(CommonActions.navigate("AdminReportDetail", { targetId: "r", targetType: "RECORDA" }));
    act(() => result.current("users"));
    expect(names()).toEqual(["AdminUsers"]);
    dispatch(CommonActions.navigate("AdminUserDetail", { userId: "u" }));
    act(() => result.current("auditLog"));
    expect(names()).toEqual(["AdminAuditLog"]);
    act(() => result.current("reports"));
    expect(names()).toEqual(["AdminReports"]);
    const key = mockState.routes[0].key;
    act(() => result.current("reports"));
    expect(mockState.routes[0].key).toBe(key);
  }
});

it("does not keep login/signup cycles and returns from password recovery", () => {
  dispatch(CommonActions.reset({ index: 0, routes: [{ name: "Login" }] }));
  for (let i = 0; i < 100; i++) {
    dispatch(StackActions.replace("SignUp"));
    dispatch(StackActions.replace("Login"));
    dispatch(CommonActions.navigate("PasswordRecovery"));
    dispatch(StackActions.popTo("Login"));
    expect(names()).toEqual(["Login"]);
  }
});
