import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { NavigationContainerRefWithCurrent } from "@react-navigation/native";

import { RootNavigator } from "@/app/navigation/RootNavigator";
import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppProviders } from "@/app/providers/AppProviders";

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

// The entry screen writes a draft, opens the camera and shows what is left of the draft.
jest.mock("@/features/splash", () => ({
  SplashScreen: function Entry() {
    const { useNavigation } = jest.requireActual("@react-navigation/native");
    const { AppText, Button } = jest.requireActual("@/components/ui");
    const { useRecordaDraft } = jest.requireActual(
      "@/features/recorda-creation/context/RecordaDraftContext"
    );
    const navigation = useNavigation();
    const draft = useRecordaDraft();
    return (
      <>
        <AppText testID="draft-description">{draft.description || "(empty)"}</AppText>
        <Button
          label="Start a Recorda"
          onPress={() => {
            draft.setDescription("abandoned caption");
            draft.setMentions([
              { avatarUrl: null, displayName: "Friend", id: "friend-1", username: "friend" }
            ]);
            navigation.navigate("Creation");
          }}
        />
      </>
    );
  }
}));
jest.mock("@/services/storage", () => ({
  secureStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    removeItem: jest.fn().mockResolvedValue(undefined),
    setItem: jest.fn()
  }
}));

it("discards the draft when the creation flow is left", async () => {
  render(
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );

  fireEvent.press(screen.getByRole("button", { name: "Start a Recorda" }));
  await act(async () => undefined);
  expect(mockNavigationRef.getCurrentRoute()?.name).toBe("Camera");

  // Same path as the back gesture or the Android back button.
  await act(async () => mockNavigationRef.goBack());

  expect(mockNavigationRef.getCurrentRoute()?.name).toBe("Splash");
  expect(screen.getByTestId("draft-description")).toHaveTextContent("(empty)");
});
