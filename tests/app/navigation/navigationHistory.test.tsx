import { CommonActions, StackActions, StackRouter } from "@react-navigation/routers";

/**
 * History rules inside a single stack (a tab's stack or the auth screens), checked on the
 * stack router itself. Tab switching and the creation modal are covered with the real
 * navigators in tabNavigation.test.tsx.
 */
const options = {
  routeNames: ["Feed", "UserProfile", "PublishedRecorda", "Login", "SignUp", "PasswordRecovery"],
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
const names = () => mockState.routes.map(({ name }) => name);

beforeEach(() => {
  mockState = router.getInitialState(options);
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
