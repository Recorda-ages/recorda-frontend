import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback } from "react";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";

import type { BottomTab } from "../components/BottomTabBar";

type StackRoute = Readonly<{
  key?: string;
  name: keyof RootStackParamList;
  params?: object;
}>;

type TabRoot = Exclude<BottomTab, "camera">;

/**
 * The stack a bottom tab press leaves behind. The app still runs on a single stack, so the
 * tabs are emulated: the Feed is always the root and the Profile sits right on top of it.
 * Routes already in the stack keep their key, so a mounted Feed (scroll position, players)
 * is reused instead of being created again. Tab hops used to push a new screen every time,
 * piling up `[Feed, Profile, Feed, Profile, ...]` behind the back gesture (FIX-01).
 */
export function routesForTab(routes: readonly StackRoute[], tab: TabRoot): StackRoute[] {
  const feed = routes.find((route) => route.name === "Feed") ?? { name: "Feed" };
  if (tab === "feed") return [feed];

  const profile = routes.find((route) => route.name === "Profile") ?? { name: "Profile" };
  return [feed, profile];
}

function isSameStack(current: readonly StackRoute[], next: readonly StackRoute[]) {
  return (
    current.length === next.length &&
    next.every((route, index) => route.key !== undefined && route.key === current[index].key)
  );
}

/**
 * Handler for `BottomTabBar`. The camera opens the creation flow on top of the current
 * screen (closing it comes back here); Feed and Profile reset the stack to that tab.
 */
export function useBottomTabNavigation() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return useCallback(
    (tab: BottomTab) => {
      if (tab === "camera") {
        navigation.navigate("Camera");
        return;
      }

      // Only what identifies each screen is carried over; nested state doesn't apply here.
      const routes = navigation
        .getState()
        .routes.map(({ key, name, params }): StackRoute => ({ key, name, params }));
      const next = routesForTab(routes, tab);
      if (isSameStack(routes, next)) return;

      navigation.reset({ index: next.length - 1, routes: next });
    },
    [navigation]
  );
}
