import type { NavigationProp } from "@react-navigation/native";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";

/**
 * Opens a profile from anywhere, trend screens included: those sit on the root stack,
 * which has no profile route of its own, so the profile opens in the Feed tab (or the
 * Profile tab for the signed-in user).
 */
export function openUserProfile(
  navigation: NavigationProp<RootStackParamList>,
  userId: string,
  currentUserId: string | undefined
) {
  if (userId === currentUserId) {
    navigation.navigate("Main", { screen: "ProfileTab", params: { screen: "Profile" } });
    return;
  }
  navigation.navigate("Main", {
    screen: "FeedTab",
    params: { screen: "UserProfile", params: { userId } }
  });
}
