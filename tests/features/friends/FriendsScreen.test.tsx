import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import React from "react";
import { I18nextProvider } from "react-i18next";

import { AUTH_ME_QUERY_KEY } from "@/features/auth/api/getCurrentUser";
import { FriendsScreen } from "@/features/friends/screens/FriendsScreen";
import * as friendsApi from "@/features/friends/api/friendsApi";
import { mockFollowers, mockFollowing } from "@/features/friends/mocks/friendsMocks";
import { i18n } from "@/i18n";
import { ApiError } from "@/services/api/errors";

jest.mock("@/features/friends/api/friendsApi", () => ({
  listFollowers: jest.fn(),
  listFollowing: jest.fn(),
  removeFollower: jest.fn()
}));

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockReset = jest.fn();
let mockRoute = {
  params: undefined as { tab?: "seguidores" | "seguindo"; userId?: string } | undefined
};

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({
    goBack: mockGoBack,
    navigate: mockNavigate,
    reset: mockReset,
    getState: () => ({
      index: 2,
      routes: [
        { name: "Feed", key: "feed" },
        { name: "Profile", key: "profile" },
        { name: "Friends", key: "friends" }
      ]
    })
  }),
  useRoute: () => mockRoute
}));

const mockListFollowers = friendsApi.listFollowers as jest.Mock;
const mockListFollowing = friendsApi.listFollowing as jest.Mock;
const mockRemoveFollower = friendsApi.removeFollower as jest.Mock;

const currentUserData = {
  user_id: "user-1",
  username: "testuser",
  name: "Test User",
  role: "USER",
  onboarding_completed: true
};

function renderScreen(userId = "user-1") {
  const client = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      queries: { gcTime: Infinity, retry: false, queryFn: () => currentUserData }
    }
  });

  if (userId) {
    client.setQueryData(AUTH_ME_QUERY_KEY, {
      ...currentUserData,
      user_id: userId
    });
  }

  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <FriendsScreen />
      </QueryClientProvider>
    </I18nextProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRoute = { params: undefined };
  mockListFollowers.mockResolvedValue(mockFollowers);
  mockListFollowing.mockResolvedValue(mockFollowing);
  mockRemoveFollower.mockResolvedValue(undefined);
});

describe("FriendsScreen", () => {
  it("renders the screen title 'Amigos'", async () => {
    renderScreen();
    expect(screen.getByText("Amigos")).toBeTruthy();
  });

  it("renders both tab bar tabs", async () => {
    renderScreen();
    expect(screen.getByText("Seguidores")).toBeTruthy();
    expect(screen.getByText("Seguindo")).toBeTruthy();
  });

  it("renders followers by default", async () => {
    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Jane Doe")).toBeTruthy();
    });
  });

  it("shows the remove button on followers tab", async () => {
    renderScreen();

    await waitFor(() => {
      expect(screen.getAllByText("Remover").length).toBeGreaterThan(0);
    });
  });

  it("switches to following tab and hides the remove button", async () => {
    renderScreen();

    await waitFor(() => expect(screen.getByText("Jane Doe")).toBeTruthy());

    fireEvent.press(screen.getByText("Seguindo"));

    await waitFor(() => {
      expect(screen.queryByText("Remover")).toBeNull();
    });
  });

  it("shows following list on the Seguindo tab", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("Seguindo"));

    await waitFor(() => {
      expect(screen.getByText("Jane Doe")).toBeTruthy();
    });
  });

  it("opens the pressed follower's profile", async () => {
    renderScreen();

    fireEvent.press(await screen.findByText("Anne Wilson"));

    expect(mockNavigate).toHaveBeenCalledWith("UserProfile", { userId: "2" }, { pop: true });
  });

  it("returns to the existing own profile without leaving a duplicate or the friends list behind", async () => {
    mockListFollowers.mockResolvedValue([
      { avatarUrl: null, displayName: "Test User", id: "user-1", username: "testuser" }
    ]);
    renderScreen();
    fireEvent.press(await screen.findByText("Test User"));
    expect(mockReset).toHaveBeenCalledWith({
      index: 1,
      routes: [
        { name: "Feed", key: "feed", params: undefined },
        { name: "Profile", key: "profile", params: undefined }
      ]
    });
  });

  it("opens the pressed following's profile", async () => {
    mockListFollowing.mockResolvedValue([
      { avatarUrl: null, displayName: "Kim Lee", id: "following-7", username: "kimlee" }
    ]);
    renderScreen();

    fireEvent.press(screen.getByText("Seguindo"));
    fireEvent.press(await screen.findByText("Kim Lee"));

    expect(mockNavigate).toHaveBeenCalledWith(
      "UserProfile",
      { userId: "following-7" },
      { pop: true }
    );
  });

  it("navigates back when the back button is pressed", async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByText("Amigos")).toBeTruthy());
    const backButtons = screen.UNSAFE_getAllByProps({ hitSlop: 8 });
    fireEvent.press(backButtons[0]);
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("shows loading indicator while fetching", async () => {
    let resolve: (v: typeof mockFollowers) => void;
    mockListFollowers.mockReturnValueOnce(new Promise((r) => (resolve = r)));

    renderScreen();

    expect(screen.queryByText("Jane Doe")).toBeNull();

    resolve!(mockFollowers);
    await waitFor(() => expect(screen.getByText("Jane Doe")).toBeTruthy());
  });

  it("opens the remove confirmation modal when remove button is tapped", async () => {
    renderScreen();

    await waitFor(() => expect(screen.getAllByText("Remover").length).toBeGreaterThan(0));

    fireEvent(screen.getAllByText("Remover")[0], "press", { stopPropagation: jest.fn() });

    await waitFor(() => {
      expect(screen.getByText("Remover seguidor")).toBeTruthy();
    });
  });

  describe("initial tab", () => {
    it("opens on Seguidores when no tab is given", async () => {
      renderScreen();

      await waitFor(() => expect(mockListFollowers).toHaveBeenCalled());
      expect(mockListFollowing).not.toHaveBeenCalled();
      expect(screen.getByRole("tab", { name: "Seguidores" })).toBeSelected();
    });

    it("opens directly on Seguidores when asked", async () => {
      mockRoute = { params: { tab: "seguidores" } };
      renderScreen();

      await waitFor(() => expect(mockListFollowers).toHaveBeenCalled());
      expect(mockListFollowing).not.toHaveBeenCalled();
      expect(screen.getByRole("tab", { name: "Seguidores" })).toBeSelected();
    });

    it("opens directly on Seguindo when asked", async () => {
      mockRoute = { params: { tab: "seguindo" } };
      renderScreen();

      await waitFor(() => expect(mockListFollowing).toHaveBeenCalled());
      expect(mockListFollowers).not.toHaveBeenCalled();
      expect(screen.getByRole("tab", { name: "Seguindo" })).toBeSelected();
      expect(screen.queryByText("Remover")).toBeNull();
    });

    it("combines the tab with the userId of the list owner", async () => {
      mockRoute = { params: { tab: "seguindo", userId: "other-user" } };
      renderScreen();

      await waitFor(() => expect(mockListFollowing).toHaveBeenCalled());
      expect(mockListFollowing).toHaveBeenCalledWith(
        "other-user",
        expect.objectContaining({ limit: 20, offset: 0 })
      );
      expect(mockListFollowers).not.toHaveBeenCalled();
    });

    it("still lets the user switch tabs afterwards", async () => {
      mockRoute = { params: { tab: "seguindo" } };
      renderScreen();
      await waitFor(() => expect(mockListFollowing).toHaveBeenCalled());

      fireEvent.press(screen.getByRole("tab", { name: "Seguidores" }));

      await waitFor(() => expect(mockListFollowers).toHaveBeenCalled());
      expect(screen.getByRole("tab", { name: "Seguidores" })).toBeSelected();
    });
  });

  it("loads a route target and hides removal for another account", async () => {
    mockRoute = { params: { userId: "other-user" } };
    renderScreen();

    await waitFor(() => expect(mockListFollowers).toHaveBeenCalled());
    expect(mockListFollowers).toHaveBeenCalledWith(
      "other-user",
      expect.objectContaining({ limit: 20, offset: 0 })
    );
    expect(screen.queryByText("Remover")).toBeNull();
  });

  it("shows a friendly message for an inaccessible private account", async () => {
    mockRoute = { params: { userId: "private-user" } };
    mockListFollowers.mockRejectedValueOnce(
      new ApiError("PRIVATE_ACCOUNT", "Esta conta é privada.", 403, null)
    );
    renderScreen();

    await waitFor(() => expect(screen.getByText("Esta conta é privada.")).toBeTruthy());
  });
});
