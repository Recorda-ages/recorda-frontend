import type { BottomTabBarProps, BottomTabNavigationOptions } from "@react-navigation/bottom-tabs";
import { CommonActions } from "@react-navigation/native";
import { type PropsWithChildren, useMemo } from "react";
import { Easing, useWindowDimensions } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

import { DeviceInsetsContext } from "@/hooks/useAppLayout";

/**
 * Tab switch as a horizontal pager, as in Instagram: the tabs sit side by side in the
 * bar's order and both screens slide together a full width, so a tab to the right comes
 * in from the right and one to the left from the left. The tab bar stays still. Runs on
 * the native driver.
 */
export function useSlideTabTransition(): BottomTabNavigationOptions {
  const { width } = useWindowDimensions();

  return useMemo(
    () => ({
      // progress: -1 for tabs before the focused one, 0 focused, 1 after it.
      sceneStyleInterpolator: ({ current }) => ({
        sceneStyle: {
          transform: [
            {
              translateX: current.progress.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [-width, 0, width]
              })
            }
          ]
        }
      }),
      transitionSpec: {
        animation: "timing",
        config: { duration: 260, easing: Easing.out(Easing.cubic) }
      }
    }),
    [width]
  );
}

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
