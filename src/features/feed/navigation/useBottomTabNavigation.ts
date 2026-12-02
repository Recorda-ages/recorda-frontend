import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback } from "react";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";

import type { BottomTab } from "../components/BottomTabBar";

/**
 * Goes to a bottom tab from inside a screen (e.g. "my own profile" from a list of people).
 * Feed and Profile switch to that tab and show its root; nothing is stacked, and the other
 * tab keeps its screens. The camera opens the creation flow over the whole app.
 */
export function useBottomTabNavigation() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return useCallback(
    (tab: BottomTab) => {
      if (tab === "camera") {
        navigation.navigate("Creation");
        return;
      }

      navigation.navigate(
        "Main",
        tab === "feed"
          ? { screen: "FeedTab", params: { screen: "Feed", pop: true } }
          : { screen: "ProfileTab", params: { screen: "Profile", pop: true } },
        { pop: true }
      );
    },
    [navigation]
  );
}
