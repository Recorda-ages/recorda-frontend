import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { CommonActions } from "@react-navigation/native";
import { type PropsWithChildren, useMemo } from "react";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

import { DeviceInsetsContext } from "@/hooks/useAppLayout";

/**
 * What a press on a custom tab bar item does, mirroring the default bottom tab bar:
 * emits `tabPress` (the active tab's stack pops to its root on it, and a tab can cancel
 * it, as the camera does) and then shows the pressed tab. Showing a tab never stacks a
 * screen: the tab navigator only changes which tab root is visible.
 */
export function pressTab(
  { navigation, state }: Pick<BottomTabBarProps, "navigation" | "state">,
  routeName: string
) {
  const route = state.routes.find((item) => item.name === routeName);
  if (!route) return;

  const focused = state.routes[state.index].key === route.key;
  const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });

  if (!focused && !event.defaultPrevented) {
    navigation.dispatch({ ...CommonActions.navigate(route.name, route.params), target: state.key });
  }
}

/**
 * The tab bar already pads itself for the home indicator, so the screens inside the tabs
 * end above it and must not add the bottom safe area again.
 */
export function TabScreenInsets({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  const value = useMemo(() => ({ ...insets, bottom: 0 }), [insets]);

  return (
    <DeviceInsetsContext.Provider value={insets}>
      <SafeAreaInsetsContext.Provider value={value}>{children}</SafeAreaInsetsContext.Provider>
    </DeviceInsetsContext.Provider>
  );
}
